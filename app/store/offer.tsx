import React, { useState } from 'react';
import { Linking, Share, View } from 'react-native';
import QRCode from 'react-native-qrcode-svg';
import { useLocalSearchParams } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { api, mediaUrl } from '../../src/lib/api';
import { fieldErrors, useGet, useSend } from '../../src/lib/hooks';
import { colors } from '../../src/lib/theme';
import { Alert } from '../../src/ui/alert';
import { AppText as Text } from '../../src/ui/AppText';
import { LeadCard } from '../../src/ui/LeadCard';
import { ProductImage } from '../../src/ui/ProductImage';
import { TermsList } from '../../src/ui/TermsList';
import { Body, Button, Card, Empty, ErrorBox, Field, H2, inr, Loading, Muted, Notice, Row, Screen, Section, Tabs, Toggle } from '../../src/ui/kit';

/** Bring a customer: their name, number and need, with their permission to share them with the seller. */
function AddLead({ id, terms, onDone }: { id: string; terms: any; onDone: () => void }) {
  const both = terms.allow_lead && terms.allow_direct;
  const [kind, setKind] = useState<string>(terms.allow_lead ? 'lead' : 'direct');
  const [f, setF] = useState<Record<string, string>>({});
  const [consent, setConsent] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState<string | null>(null);
  const add = useSend<any>(`/store/offers/${id}/leads`, { success: kind === 'direct' ? 'Order sent to the seller' : 'Lead sent to the seller', onDone: () => { setF({}); setConsent(false); onDone(); } });
  const ok = (f.customer_name ?? '').trim().length >= 2 && (f.customer_phone ?? '').length === 10 && consent;
  return (
    <Card style={{ gap: 10 }}>
      <H2>Add a customer</H2>
      {both && <Tabs options={[['lead', `Lead (${inr(terms.lead_incentive)})`], ['direct', `Customer ordered (${inr(terms.sale_incentive)})`]]} value={kind} onChange={setKind} />}
      <Muted>{kind === 'direct' ? 'The customer has decided to buy. The seller delivers and you earn once it is sold.' : 'The seller calls the customer. You earn if they buy.'}</Muted>
      <Field label="Customer name" value={f.customer_name ?? ''} onChangeText={(v) => setF({ ...f, customer_name: v })} autoCapitalize="words" error={errors.customer_name} />
      <Field label="Customer mobile number" value={f.customer_phone ?? ''} onChangeText={(v) => setF({ ...f, customer_phone: v.replace(/\D/g, '') })} keyboardType="phone-pad" maxLength={10} error={errors.customer_phone} />
      <Field label="What they need (optional)" value={f.need ?? ''} onChangeText={(v) => setF({ ...f, need: v })} placeholder="For example wants EMI, black colour" />
      <Toggle label="The customer agreed" help="I asked the customer, and they agreed that I share their name and number with the seller for this offer." value={consent} onChange={setConsent} />
      {!!msg && <Notice>{msg}</Notice>}
      <Button title={kind === 'direct' ? 'Send order to seller' : 'Send lead to seller'} loading={add.isPending} disabled={!ok}
        onPress={() => { setErrors({}); setMsg(null); add.mutate({ kind, customer_name: f.customer_name.trim(), customer_phone: f.customer_phone, ...(f.need?.trim() ? { need: f.need.trim() } : {}), consent: true }, { onError: (e: any) => { setErrors(fieldErrors(e)); setMsg(e.message); } }); }} />
    </Card>
  );
}

/** An offer from another shop: read the terms, join it, share my referral QR, and bring customers. */
export default function Offer() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const qc = useQueryClient();
  const q = useGet<any>(`/store/offers/${id}`);
  const [agree, setAgree] = useState(false);
  const refresh = () => { q.refetch(); qc.invalidateQueries({ queryKey: ['/store/offers'] }); qc.invalidateQueries({ queryKey: ['/store/leads/mine'] }); };
  const accept = useSend<any>(`/store/offers/${id}/accept`, { success: 'You joined this offer', onDone: () => { setAgree(false); refresh(); } });
  if (q.isLoading) return <Screen><Loading /></Screen>;
  if (q.error) return <Screen><ErrorBox error={q.error} retry={q.refetch} /></Screen>;
  const o = q.data; const pt = o.partnership;
  const joined = pt?.status === 'active';
  const running = o.status === 'active' && new Date(o.terms.valid_until).getTime() > Date.now();
  const shareText = pt ? `${o.title} from ${o.owner.name}: ${inr(o.terms.price)}${o.terms.customer_offer ? `, ${o.terms.customer_offer}` : ''}. Open it in the AAYME app with code AYR-${pt.referral_code}: ${pt.qr_text}` : '';
  function leave() {
    Alert.alert('Leave this offer?', 'You can no longer bring leads. Leads you already brought stay yours.', [{ text: 'Cancel', style: 'cancel' }, { text: 'Leave', style: 'destructive', onPress: async () => {
      try { await api(`/store/offers/${id}/leave`, { body: {} }); refresh(); } catch (e: any) { Alert.alert('Not left', e.message); }
    } }]);
  }
  return (
    <Screen onRefresh={q.refetch} refreshing={q.isRefetching}>
      <Card style={{ gap: 8 }}>
        <Row style={{ flexWrap: 'nowrap', gap: 12, alignItems: 'flex-start' }}>
          <ProductImage uri={mediaUrl(o.image_url)} size={80} />
          <View style={{ flex: 1, gap: 3 }}>
            <H2>{o.title}</H2>
            <Muted>{`By ${o.owner.name}${o.owner.address ? `, ${o.owner.address}` : ''}`}</Muted>
            {!!o.owner.phone && <Row><Button small variant="ghost" title="Call the seller" onPress={() => Linking.openURL(`tel:${o.owner.phone}`)} /></Row>}
          </View>
        </Row>
      </Card>
      {!running && <Notice tone="warn">This offer is not running right now.</Notice>}

      {joined && pt.new_terms && (
        <Notice tone="warn">The seller changed the terms. Customers you bring still use the terms you accepted, until you accept the new ones below.</Notice>
      )}

      {joined && (
        <Card style={{ alignItems: 'center', gap: 8 }}>
          <Muted>Your referral code</Muted>
          <Text selectable style={{ fontSize: 26, fontWeight: '800', letterSpacing: 3, color: colors.text }}>{`AYR-${pt.referral_code}`}</Text>
          <View style={{ backgroundColor: '#fff', padding: 12, borderRadius: 12 }}><QRCode value={pt.qr_text} size={180} /></View>
          <Muted style={{ textAlign: 'center' }}>Customers scan this in the AAYME app, see the offer and tap "I'm interested". The lead comes to you.</Muted>
          <Row>
            <Button small title="Share on WhatsApp" onPress={() => Linking.openURL(`https://wa.me/?text=${encodeURIComponent(shareText)}`)} />
            <Button small variant="ghost" title="Share" onPress={() => Share.share({ message: shareText }).catch(() => {})} />
          </Row>
        </Card>
      )}

      {joined && running && <AddLead id={id} terms={pt.accepted_terms} onDone={refresh} />}

      <Section title={joined ? (pt.new_terms ? 'New terms' : 'Your terms') : 'Terms'} />
      <TermsList t={joined && !pt.new_terms ? pt.accepted_terms : o.terms} showIncentive />

      {running && (!joined || pt.new_terms) && (
        <Card style={{ gap: 8 }}>
          <Toggle label="I agree to these terms" help="The incentive above is fixed for leads you bring under these terms. If the seller changes them later, you decide whether to accept." value={agree} onChange={setAgree} />
          <Button title={joined ? 'Accept the new terms' : 'Join this offer'} disabled={!agree} loading={accept.isPending} onPress={() => accept.mutate({ version_id: o.terms.id, agree: true }, { onError: () => q.refetch() })} />
        </Card>
      )}

      {joined && (<>
        <Section title={`My customers (${o.leads.length})`} />
        {!o.leads.length ? <Empty text="No customers yet. Share your QR or add a customer above." /> : o.leads.map((l: any) => <LeadCard key={l.id} l={{ ...l, owner_shop: o.owner.name }} owner={false} />)}
        <Button variant="ghost" title="Leave this offer" onPress={leave} />
      </>)}
    </Screen>
  );
}
