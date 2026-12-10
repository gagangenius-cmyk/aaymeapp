import React, { useState } from 'react';
import { Linking, Pressable, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../../src/lib/theme';
import { AppText as Text } from '../../src/ui/AppText';
import { useRouter } from 'expo-router';
import { fieldErrors, useGet, useSend } from '../../src/lib/hooks';
import { Alert } from '../../src/ui/alert';
import { Body, Button, Card, Chip, Empty, ErrorBox, Field, H2, inr, Loading, Muted, Row, Screen } from '../../src/ui/kit';
import { SearchBar } from '../../src/ui/SearchBar';

const SOURCE: Record<string, string> = { qr: 'Joined by QR', online: 'Ordered online', counter: 'Billed at the counter', manual: 'Added by you' };
const loginText = (phone: string, password: string) => `Your AAYME login\nMobile: ${phone}\nPassword: ${password}\nDownload the AAYME app and sign in. You can change the password later with "Forgot password".`;

/** Set (or create) the app login of one customer: their mobile number + a password the retailer shares with them. */
function LoginBox({ c, onClose }: { c: any; onClose: () => void }) {
  const [pw, setPw] = useState('');
  const [err, setErr] = useState<string | undefined>();
  const done = () => {
    Alert.alert('Login ready', `Mobile: ${c.phone}\nPassword: ${pw}`, [
      { text: 'Send on WhatsApp', onPress: () => Linking.openURL(`https://wa.me/91${c.phone}?text=${encodeURIComponent(loginText(c.phone, pw))}`) },
      { text: 'OK' },
    ]);
    onClose();
  };
  const create = useSend<any>('/store/customers', { invalidate: ['/store/customers'], onDone: done });
  const reset = useSend<any>(`/store/customers/${c.id}/password`, { invalidate: ['/store/customers'], onDone: done });
  const m = c.has_app ? reset : create;
  return (
    <>
      <Field label={c.has_app ? 'New password (8+ characters)' : 'Password for the customer (8+ characters)'} value={pw} onChangeText={setPw} error={err} placeholder="Customer signs in with mobile + this password" />
      <Row>
        <Button small title={c.has_app ? 'Set password' : 'Create login'} loading={m.isPending} disabled={pw.length < 8}
          onPress={() => { setErr(undefined); m.mutate(c.has_app ? { password: pw } : { name: c.name, phone: c.phone, password: pw }, { onError: (e) => setErr(fieldErrors(e).password) }); }} />
        <Button small variant="ghost" title="Cancel" onPress={onClose} />
      </Row>
    </>
  );
}

/** Round icon button with a caption under it (Call, WhatsApp...), for actions on a contact. */
function IconAction({ icon, label, color, onPress }: { icon: keyof typeof Ionicons.glyphMap; label: string; color: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} style={({ pressed }) => ({ flex: 1, alignItems: 'center', gap: 4, paddingVertical: 6, opacity: pressed ? 0.6 : 1 })}>
      <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: color + '14', alignItems: 'center', justifyContent: 'center' }}><Ionicons name={icon} size={20} color={color} /></View>
      <Text style={{ fontSize: 11.5, color: colors.text, fontWeight: '600' }} numberOfLines={1}>{label}</Text>
    </Pressable>
  );
}
const initials = (n: string) => n.trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase()).join('') || '?';

/** The store's customers: who joined by QR, who ordered, who was billed at the counter, and what each has spent. */
export default function StoreCustomers() {
  const router = useRouter();
  const [find, setFind] = useState('');
  const [f, setF] = useState<Record<string, string>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [loginFor, setLoginFor] = useState<number | null>(null);
  const [adding, setAdding] = useState(false);
  const q = useGet<any>('/store/customers', { q: find.trim() || undefined });
  const added = (r: any) => {
    const pw = f.password;
    setF({}); setAdding(false);
    if (pw && r.has_app) Alert.alert('Customer added with login', `Mobile: ${r.phone}\nPassword: ${pw}`, [
      { text: 'Send on WhatsApp', onPress: () => Linking.openURL(`https://wa.me/91${r.phone}?text=${encodeURIComponent(loginText(r.phone, pw))}`) },
      { text: 'OK' },
    ]);
  };
  const add = useSend<any>('/store/customers', { invalidate: ['/store/customers', '/store/dashboard'], success: 'Customer added', onDone: added });
  const pwOk = !f.password || f.password.length >= 8;
  return (
    <Screen onRefresh={q.refetch} refreshing={q.isRefetching}>
      {adding ? (
        <Card>
          <Row style={{ justifyContent: 'space-between' }}><H2>Add a customer</H2><Pressable onPress={() => { setAdding(false); setErrors({}); }} hitSlop={10} accessibilityLabel="Close"><Ionicons name="close" size={22} color={colors.muted} /></Pressable></Row>
          <Field label="Name" value={f.name ?? ''} onChangeText={(v) => setF({ ...f, name: v })} autoCapitalize="words" error={errors.name} />
          <Field label="Mobile number" value={f.phone ?? ''} onChangeText={(v) => setF({ ...f, phone: v.replace(/\D/g, '') })} keyboardType="phone-pad" maxLength={10} error={errors.phone} />
          <Field label="App password (optional, 8+ characters)" value={f.password ?? ''} onChangeText={(v) => setF({ ...f, password: v })} placeholder="Set one to give them an app login" error={errors.password} />
          <Muted>With a password, the customer can sign in to the AAYME app with this mobile number and password.</Muted>
          <Button title="Add customer" loading={add.isPending} disabled={(f.name ?? '').trim().length < 2 || (f.phone ?? '').length !== 10 || !pwOk}
            onPress={() => { setErrors({}); add.mutate({ name: f.name.trim(), phone: f.phone, ...(f.password ? { password: f.password } : {}) }, { onError: (e) => setErrors(fieldErrors(e)) }); }} />
        </Card>
      ) : <Button title="+ Add a customer" onPress={() => setAdding(true)} />}
      <SearchBar value={find} onChange={setFind} placeholder="Search by name or phone number" />
      {!!q.data?.customers?.length && <Muted>{`${q.data.customers.length} ${q.data.customers.length === 1 ? 'customer' : 'customers'}`}</Muted>}
      {q.isLoading ? <Loading /> : q.error ? <ErrorBox error={q.error} retry={q.refetch} /> : !q.data.customers.length ? <Empty text="No customers yet. Share your store QR code." /> :
        q.data.customers.map((c: any) => (
          <Card key={c.id} style={{ gap: 10 }}>
            <Row style={{ flexWrap: 'nowrap', gap: 12 }}>
              <View style={{ width: 46, height: 46, borderRadius: 23, backgroundColor: colors.primary + '18', alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: colors.primary, fontWeight: '800', fontSize: 16 }}>{initials(c.name)}</Text></View>
              <View style={{ flex: 1, gap: 2 }}>
                <Row style={{ justifyContent: 'space-between', flexWrap: 'nowrap' }}><Body style={{ fontWeight: '700', flex: 1 }} >{c.name}</Body>{c.has_app && <Chip label="On AAYME" tone="ok" />}</Row>
                <Muted>{c.phone} · {SOURCE[c.source] ?? c.source}</Muted>
                <Muted>{c.orders} {c.orders === 1 ? 'order' : 'orders'} · {inr(c.spent)}</Muted>
              </View>
            </Row>
            <View style={{ flexDirection: 'row', borderTopWidth: 1, borderColor: colors.border, paddingTop: 6 }}>
              <IconAction icon="call" label="Call" color={colors.primary} onPress={() => Linking.openURL(`tel:${c.phone}`)} />
              <IconAction icon="logo-whatsapp" label="WhatsApp" color="#1DA851" onPress={() => Linking.openURL(`https://wa.me/91${c.phone}`)} />
              <IconAction icon="create-outline" label="Edit & dates" color="#8E44AD" onPress={() => router.push({ pathname: '/store/occasions', params: { id: String(c.id) } })} />
              {!c.has_app && <IconAction icon="person-add-outline" label="Create login" color={colors.cta} onPress={() => setLoginFor(c.id)} />}
              {c.has_app && c.login_by_you && <IconAction icon="key-outline" label="Set password" color={colors.cta} onPress={() => setLoginFor(c.id)} />}
            </View>
            {loginFor === c.id && <LoginBox c={c} onClose={() => setLoginFor(null)} />}
          </Card>
        ))}
    </Screen>
  );
}
