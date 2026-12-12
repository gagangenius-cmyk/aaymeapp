import React, { useState } from 'react';
import { Linking, Pressable, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { api } from '../../src/lib/api';
import { fieldErrors, useGet, useSend } from '../../src/lib/hooks';
import { colors } from '../../src/lib/theme';
import { Alert } from '../../src/ui/alert';
import { Avatar, IconAction } from '../../src/ui/IconAction';
import { Body, Button, Card, Chip, Empty, ErrorBox, Field, H2, inr, Loading, Muted, Notice, Row, Screen } from '../../src/ui/kit';
import { useQueryClient } from '@tanstack/react-query';

const loginText = (phone: string, password: string, code?: string | null) =>
  `Your AAYME shop login\nMobile: ${phone}\nPassword: ${password}${code ? `\nStore code: ${code}` : ''}\nDownload the AAYME app and sign in. Your shop runs free under my AAYME plan.`;

function shareLogin(phone: string, password: string, code?: string | null) {
  Alert.alert('Login ready', `Mobile: ${phone}\nPassword: ${password}`, [
    { text: 'Send on WhatsApp', onPress: () => Linking.openURL(`https://wa.me/91${phone}?text=${encodeURIComponent(loginText(phone, password, code))}`) },
    { text: 'OK' },
  ]);
}

/** A new password for a Sub Retailer login this shop made. */
function PasswordBox({ s, onClose }: { s: any; onClose: () => void }) {
  const [pw, setPw] = useState('');
  const [err, setErr] = useState<string | undefined>();
  const m = useSend<any>(`/store/subs/${s.id}/password`, { onDone: () => { shareLogin(s.phone, pw, s.store_code); onClose(); } });
  return (
    <>
      <Field label="New password (8+ characters)" value={pw} onChangeText={setPw} error={err} />
      <Row>
        <Button small title="Set password" loading={m.isPending} disabled={pw.length < 8} onPress={() => { setErr(undefined); m.mutate({ password: pw }, { onError: (e) => setErr(fieldErrors(e).password) }); }} />
        <Button small variant="ghost" title="Cancel" onPress={onClose} />
      </Row>
    </>
  );
}

/** Main Retailer: the shops under them (Sub Retailers), adding one, and their coins. */
export default function SubRetailers() {
  const router = useRouter();
  const qc = useQueryClient();
  const q = useGet<any>('/store/subs');
  const [adding, setAdding] = useState(false);
  const [f, setF] = useState<Record<string, string>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pwFor, setPwFor] = useState<number | null>(null);
  const set = (k: string, clean?: (v: string) => string) => (v: string) => setF((s) => ({ ...s, [k]: clean ? clean(v) : v }));
  const digits = (v: string) => v.replace(/\D/g, '');
  const add = useSend<any>('/store/subs', {
    invalidate: ['/store/subs', '/store/dashboard', '/store/me'],
    onDone: (r) => { const pw = f.password; setF({}); setAdding(false); shareLogin(r.phone, pw, r.store_code); },
  });
  const ready = (f.name ?? '').trim().length >= 2 && (f.phone ?? '').length === 10 && (f.shop_name ?? '').trim().length >= 2 && (f.pincode ?? '').length === 6 && (f.password ?? '').length >= 8;

  function remove(s: any) {
    Alert.alert(`Remove ${s.shop_name}?`, 'The shop keeps its own login, customers and products, but stops running on your plan. Coins it already earned can still be spent at your shop.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Remove', style: 'destructive', onPress: async () => {
        try { await api(`/store/subs/${s.id}`, { method: 'DELETE', body: {} }); qc.invalidateQueries({ queryKey: ['/store/subs'] }); qc.invalidateQueries({ queryKey: ['/store/dashboard'] }); }
        catch (e: any) { Alert.alert('Not removed', e.message); }
      } },
    ]);
  }

  if (q.isLoading) return <Screen><Loading /></Screen>;
  if (q.error) return <Screen><ErrorBox error={q.error} retry={q.refetch} /></Screen>;
  const d = q.data;
  if (!d.can_add) return <Screen><Notice tone="info">Your shop is a Sub Retailer, so it cannot have Sub Retailers of its own.</Notice><Button title="My Main Retailer" onPress={() => router.replace('/store/main-retailer')} /></Screen>;

  return (
    <Screen onRefresh={q.refetch} refreshing={q.isRefetching}>
      <Card style={{ gap: 8 }}>
        <Row style={{ flexWrap: 'nowrap', gap: 10 }}>
          <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: colors.primary + '14', alignItems: 'center', justifyContent: 'center' }}><Ionicons name="git-branch" size={20} color={colors.primary} /></View>
          <View style={{ flex: 1 }}><H2>Grow with Sub Retailers</H2></View>
        </Row>
        <Muted>Add nearby shops under you. Each gets its own login and online shop, free on your AAYME plan. When their customers buy from your shop, they earn your coins, which they can spend only at your shop.</Muted>
        <Row style={{ justifyContent: 'space-between' }}>
          <Chip label={d.rules.enabled ? `Coins on: ${d.rules.coins_per_100} per ₹100` : 'Coins are off'} tone={d.rules.enabled ? 'ok' : 'warn'} />
          <Button small variant="ghost" title="Coins & codes" onPress={() => router.push('/store/coins')} />
        </Row>
      </Card>

      {!d.rules.enabled && !!d.subs.length && <Notice tone="warn">Coins are off, so your Sub Retailers earn nothing on your sales yet. Switch them on in "Coins & codes".</Notice>}

      {adding ? (
        <Card>
          <Row style={{ justifyContent: 'space-between' }}><H2>Add a Sub Retailer</H2><Pressable onPress={() => { setAdding(false); setErrors({}); }} hitSlop={10} accessibilityLabel="Close"><Ionicons name="close" size={22} color={colors.muted} /></Pressable></Row>
          <Field label="Shop name" value={f.shop_name ?? ''} onChangeText={set('shop_name')} autoCapitalize="words" error={errors.shop_name} />
          <Field label="Owner name" value={f.name ?? ''} onChangeText={set('name')} autoCapitalize="words" error={errors.name} />
          <Field label="Mobile number" value={f.phone ?? ''} onChangeText={set('phone', digits)} keyboardType="phone-pad" maxLength={10} error={errors.phone} />
          <Field label="Pincode" value={f.pincode ?? ''} onChangeText={set('pincode', digits)} keyboardType="number-pad" maxLength={6} error={errors.pincode} />
          <Field label="Shop address (optional)" value={f.address ?? ''} onChangeText={set('address')} error={errors.address} />
          <Field label="Password for their login (8+ characters)" value={f.password ?? ''} onChangeText={set('password')} error={errors.password} />
          <Muted>They sign in to the AAYME app with this mobile number and password. You can send the details on WhatsApp next.</Muted>
          <Button title="Add Sub Retailer" loading={add.isPending} disabled={!ready}
            onPress={() => { setErrors({}); add.mutate({ name: f.name.trim(), phone: f.phone, shop_name: f.shop_name.trim(), pincode: f.pincode, password: f.password, ...(f.address?.trim() ? { address: f.address.trim() } : {}) }, { onError: (e) => setErrors(fieldErrors(e)) }); }} />
        </Card>
      ) : <Button title="+ Add a Sub Retailer" onPress={() => setAdding(true)} />}

      {!!d.subs.length && <Muted>{`${d.subs.length} ${d.subs.length === 1 ? 'Sub Retailer' : 'Sub Retailers'}`}</Muted>}
      {!d.subs.length ? <Empty text="No Sub Retailers yet. Add a nearby shop to start." /> : d.subs.map((s: any) => (
        <Card key={s.id} style={{ gap: 10 }}>
          <Row style={{ flexWrap: 'nowrap', gap: 12 }}>
            <Avatar name={s.shop_name} />
            <View style={{ flex: 1, gap: 2 }}>
              <Row style={{ justifyContent: 'space-between', flexWrap: 'nowrap' }}><Body style={{ fontWeight: '700', flex: 1 }}>{s.shop_name}</Body>{!s.is_active && <Chip label="Blocked" tone="danger" />}</Row>
              <Muted>{`${s.name} · ${s.phone} · ${s.pincode}`}</Muted>
              <Muted>{`${s.customers} ${s.customers === 1 ? 'customer' : 'customers'} · ${s.coins_earned} coins earned · ${inr(s.sales_through_customers)} sales to you`}</Muted>
            </View>
          </Row>
          <View style={{ flexDirection: 'row', borderTopWidth: 1, borderColor: colors.border, paddingTop: 6 }}>
            <IconAction icon="call" label="Call" color={colors.primary} onPress={() => Linking.openURL(`tel:${s.phone}`)} />
            <IconAction icon="logo-whatsapp" label="WhatsApp" color="#1DA851" onPress={() => Linking.openURL(`https://wa.me/91${s.phone}`)} />
            <IconAction icon="key-outline" label="Set password" color={colors.cta} onPress={() => setPwFor(pwFor === s.id ? null : s.id)} />
            <IconAction icon="remove-circle-outline" label="Remove" color={colors.danger} onPress={() => remove(s)} />
          </View>
          {pwFor === s.id && <PasswordBox s={s} onClose={() => setPwFor(null)} />}
        </Card>
      ))}
    </Screen>
  );
}
