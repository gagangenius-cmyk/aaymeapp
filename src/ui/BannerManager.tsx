import React, { useState } from 'react';
import { BANNER_ASPECT, BANNER_HINT, BANNER_RATIO } from '../lib/banner';
import { Image, Linking } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { useQueryClient } from '@tanstack/react-query';
import { api, imageMime, mediaUrl, uploadRaw } from '../lib/api';
import { useGet } from '../lib/hooks';
import { Alert } from './alert';
import { PromptModal } from './PromptModal';
import { Body, Button, Card, Chip, Empty, ErrorBox, Field, H2, inr, Loading, Muted, Row, Screen } from './kit';

const CATEGORIES: [string, string][] = [['offer', 'Offer'], ['festival', 'Festival'], ['product', 'Product'], ['brand', 'Brand'], ['other', 'Other']];
const POSITIONS: [string, string][] = [['home', 'Customer home'], ['category', 'Category page'], ['store', 'Store page']];
const STATUS: Record<string, [string, 'ok' | 'warn' | 'danger']> = { draft: ['Not submitted', 'warn'], pending: ['Waiting for approval', 'warn'], approved: ['Approved', 'ok'], rejected: ['Not approved', 'danger'], paused: ['Paused', 'danger'] };

/**
 * Advertisement banners. For the admin: upload company banners, approve paid ones, set the paid plans and see views and clicks.
 * For a retailer: book a paid banner (plan, picture, payment reference) and follow it.
 */
export function BannerManager({ admin }: { admin?: boolean }) {
  const qc = useQueryClient();
  const list = useGet<any>('/ads');
  const plans = useGet<any>('/ads/plans');
  const [f, setF] = useState<Record<string, string>>({ category: 'offer', position: 'home' });
  const [planId, setPlanId] = useState<number | null>(null);
  const [image, setImage] = useState<ImagePicker.ImagePickerAsset | null>(null);
  const [plan, setPlan] = useState<Record<string, string>>({});
  const [refs, setRefs] = useState<Record<number, string>>({});
  const [reject, setReject] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const set = (k: string) => (v: string) => setF((s) => ({ ...s, [k]: v }));
  const refresh = () => { qc.invalidateQueries({ queryKey: ['/ads'] }); qc.invalidateQueries({ queryKey: ['/ads/plans'] }); };
  const run = async (fn: () => Promise<unknown>, done?: string) => {
    setBusy(true);
    try { await fn(); if (done) Alert.alert('Done', done); } catch (e: any) { Alert.alert('Failed', e.message); } finally { setBusy(false); refresh(); }
  };
  const pick = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) { Alert.alert('Permission needed', 'Allow access to add a photo.'); return null; }
    const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.7, allowsEditing: true, aspect: BANNER_ASPECT, exif: false });
    return r.canceled ? null : r.assets[0];
  };
  const upload = (id: number, img: ImagePicker.ImagePickerAsset) => uploadRaw(`/ads/${id}/image`, img.uri, imageMime(img.mimeType));
  const create = () => run(async () => {
    const b = await api<any>('/ads', { body: { title: (f.title ?? '').trim(), category: f.category, position: f.position, pincodes: (f.pincodes ?? '').trim() || null,
      starts_on: (f.starts_on ?? '').trim() || null, ...(admin ? { ends_on: (f.ends_on ?? '').trim() || null } : { plan_id: planId }) } });
    await upload(b.id, image!);
    setF({ category: 'offer', position: 'home' }); setImage(null); setPlanId(null);
  }, admin ? 'The banner is live.' : 'Banner saved. Now pay and enter the reference below.');
  if (list.isLoading || plans.isLoading) return <Screen><Loading /></Screen>;
  if (list.error) return <Screen><ErrorBox error={list.error} retry={list.refetch} /></Screen>;
  const activePlans: any[] = (plans.data?.plans ?? []).filter((p: any) => p.is_active);
  const pay = list.data.pay_to;
  const canCreate = admin || activePlans.length > 0;
  return (
    <Screen onRefresh={() => { list.refetch(); plans.refetch(); }} refreshing={list.isRefetching}>
      {!canCreate ? <Card><Muted>Paid banners are not open yet. The company will announce when you can book one.</Muted></Card> : (
        <Card>
          <H2>{admin ? 'New company banner' : 'Book a banner'}</H2>
          {!admin && <><Muted>Plan</Muted><Row>{activePlans.map((p) => <Chip key={p.id} label={`${p.name} · ${p.days} days · ${inr(p.price)}`} active={planId === p.id} onPress={() => setPlanId(p.id)} />)}</Row></>}
          <Field label="Banner title" value={f.title ?? ''} onChangeText={set('title')} />
          <Muted>Type</Muted>
          <Row>{CATEGORIES.map(([k, l]) => <Chip key={k} label={l} active={f.category === k} onPress={() => set('category')(k)} />)}</Row>
          <Muted>Where it shows</Muted>
          <Row>{POSITIONS.map(([k, l]) => <Chip key={k} label={l} active={f.position === k} onPress={() => set('position')(k)} />)}</Row>
          <Field label="Pincodes (leave empty for all India)" value={f.pincodes ?? ''} onChangeText={set('pincodes')} placeholder="135001, 1360" />
          <Muted>A full pincode, or its first digits for a bigger area, separated by commas.</Muted>
          <Field label="Starts (YYYY-MM-DD)" value={f.starts_on ?? ''} onChangeText={set('starts_on')} maxLength={10} />
          {admin && <Field label="Ends (YYYY-MM-DD)" value={f.ends_on ?? ''} onChangeText={set('ends_on')} maxLength={10} />}
          {!!image && <Image source={{ uri: image.uri }} resizeMode="cover" style={{ width: '100%', aspectRatio: BANNER_RATIO, borderRadius: 16 }} />}
          <Button small variant="ghost" title={image ? 'Change banner' : 'Add banner picture'} onPress={async () => { const i = await pick(); if (i) setImage(i); }} />
          <Muted>{BANNER_HINT}</Muted>
          <Button title="Save banner" onPress={create} loading={busy} disabled={(f.title ?? '').trim().length < 2 || !image || (!admin && !planId)} />
        </Card>
      )}
      {admin && (
        <Card>
          <H2>Paid plans</H2>
          <Muted>Retailers can book banners only while a plan is on.</Muted>
          {(plans.data?.plans ?? []).map((p: any) => (
            <Row key={p.id} style={{ justifyContent: 'space-between' }}>
              <Body style={{ flex: 1 }}>{`${p.name} · ${p.days} days · ${inr(p.price)}`}</Body>
              <Button small variant="ghost" title={p.is_active ? 'Turn off' : 'Turn on'} onPress={() => run(() => api(`/ads/plans/${p.id}`, { method: 'PUT', body: { is_active: !p.is_active } }))} />
            </Row>
          ))}
          <Field label="Plan name" value={plan.name ?? ''} onChangeText={(v) => setPlan({ ...plan, name: v })} />
          <Row style={{ flexWrap: 'nowrap' }}>
            <Field label="Days" value={plan.days ?? ''} onChangeText={(v) => setPlan({ ...plan, days: v })} keyboardType="number-pad" style={{ flex: 1 }} />
            <Field label="Price" value={plan.price ?? ''} onChangeText={(v) => setPlan({ ...plan, price: v })} keyboardType="decimal-pad" style={{ flex: 1 }} />
          </Row>
          <Button small title="Add plan" disabled={!plan.name?.trim() || !Number(plan.days) || !Number(plan.price)} onPress={() => run(async () => { await api('/ads/plans', { body: { name: plan.name.trim(), days: Number(plan.days), price: plan.price } }); setPlan({}); })} />
        </Card>
      )}
      <H2>{admin ? 'All banners' : 'My banners'}</H2>
      {!list.data.banners.length ? <Empty text="No banners yet" /> : list.data.banners.map((b: any) => (
        <Card key={b.id}>
          {!!b.image_url && <Image source={{ uri: mediaUrl(b.image_url)! }} resizeMode="cover" style={{ width: '100%', aspectRatio: BANNER_RATIO, borderRadius: 16 }} />}
          <Row style={{ justifyContent: 'space-between' }}><Body style={{ fontWeight: '800', flex: 1 }}>{b.title}</Body><Chip label={STATUS[b.status][0]} tone={STATUS[b.status][1]} /></Row>
          <Muted>{POSITIONS.find(([k]) => k === b.position)?.[1]} · {b.pincodes ?? 'All India'}{b.starts_on ? ` · ${b.starts_on} to ${b.ends_on ?? 'open'}` : ''}</Muted>
          {admin && <Muted>{b.retailer_name ? `${b.retailer_name} · ${b.plan_name} · ${inr(b.price)}${b.payment_ref ? ` · Ref ${b.payment_ref}` : ''}` : 'Company banner'}</Muted>}
          <Muted>{`${b.views} views · ${b.clicks} clicks`}</Muted>
          {!!b.reject_reason && <Muted>{b.reject_reason}</Muted>}
          {!b.image_url && <Button small variant="ghost" title="Add banner picture" onPress={async () => { const i = await pick(); if (i) run(() => upload(b.id, i)); }} />}
          {!admin && (b.status === 'draft' || b.status === 'rejected') && (<>
            <Muted>{`Pay ${inr(b.price)} to ${pay?.payee ?? 'the company'}${pay?.upi_id ? ` (UPI ${pay.upi_id})` : ''}, then enter the transaction reference.`}</Muted>
            {!!pay?.upi_id && <Button small variant="ghost" title="Pay with a UPI app" onPress={() => Linking.openURL(`upi://pay?pa=${encodeURIComponent(pay.upi_id)}&pn=${encodeURIComponent(pay.payee)}&am=${b.price}&cu=INR`).catch(() => Alert.alert('UPI', 'No UPI app was found on this phone.'))} />}
            <Field label="Transaction reference" value={refs[b.id] ?? ''} onChangeText={(v) => setRefs({ ...refs, [b.id]: v })} />
            <Button small title="Send for approval" loading={busy} disabled={(refs[b.id] ?? '').trim().length < 4 || !b.image_url} onPress={() => run(() => api(`/ads/${b.id}/payment`, { body: { reference: refs[b.id].trim() } }), 'Sent. It goes live after the company approves it.')} />
          </>)}
          <Row>
            {admin && b.status === 'pending' && <Button small title="Approve" onPress={() => Alert.alert('Approve this banner?', 'Approve only after the money has reached the company account.', [{ text: 'Cancel', style: 'cancel' }, { text: 'Approve', onPress: () => { run(() => api(`/ads/${b.id}/approve`, { method: 'POST', body: {} })); } }])} />}
            {admin && b.status === 'pending' && <Button small variant="ghost" title="Reject" onPress={() => setReject(b.id)} />}
            {admin && b.status === 'approved' && <Button small variant="ghost" title="Pause" onPress={() => run(() => api(`/ads/${b.id}/pause`, { method: 'POST', body: {} }))} />}
            {admin && b.status === 'paused' && <Button small variant="ghost" title="Resume" onPress={() => run(() => api(`/ads/${b.id}/resume`, { method: 'POST', body: {} }))} />}
            {(admin || b.status === 'draft' || b.status === 'rejected') && <Button small variant="danger" title="Remove" onPress={() => Alert.alert('Remove this banner?', b.title, [{ text: 'Keep', style: 'cancel' }, { text: 'Remove', style: 'destructive', onPress: () => { run(() => api(`/ads/${b.id}`, { method: 'DELETE' })); } }])} />}
          </Row>
        </Card>
      ))}
      <PromptModal visible={reject != null} title="Reject banner" label="Reason" minLength={3} danger confirmLabel="Reject" onCancel={() => setReject(null)}
        onSubmit={(reason) => { const id = reject; setReject(null); run(() => api(`/ads/${id}/reject`, { body: { reason } })); }} />
    </Screen>
  );
}
