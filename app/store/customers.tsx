import React, { useState } from 'react';
import { Linking } from 'react-native';
import { useRouter } from 'expo-router';
import { fieldErrors, useGet, useSend } from '../../src/lib/hooks';
import { Alert } from '../../src/ui/alert';
import { Body, Button, Card, Chip, Empty, ErrorBox, Field, H2, inr, Loading, Muted, Row, Screen } from '../../src/ui/kit';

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

/** The store's customers: who joined by QR, who ordered, who was billed at the counter, and what each has spent. */
export default function StoreCustomers() {
  const router = useRouter();
  const [find, setFind] = useState('');
  const [f, setF] = useState<Record<string, string>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [loginFor, setLoginFor] = useState<number | null>(null);
  const q = useGet<any>('/store/customers', { q: find.trim() || undefined });
  const added = (r: any) => {
    const pw = f.password;
    setF({});
    if (pw && r.has_app) Alert.alert('Customer added with login', `Mobile: ${r.phone}\nPassword: ${pw}`, [
      { text: 'Send on WhatsApp', onPress: () => Linking.openURL(`https://wa.me/91${r.phone}?text=${encodeURIComponent(loginText(r.phone, pw))}`) },
      { text: 'OK' },
    ]);
  };
  const add = useSend<any>('/store/customers', { invalidate: ['/store/customers', '/store/dashboard'], success: 'Customer added', onDone: added });
  const pwOk = !f.password || f.password.length >= 8;
  return (
    <Screen onRefresh={q.refetch} refreshing={q.isRefetching}>
      <Card>
        <H2>Add a customer</H2>
        <Row><Field label="Name" value={f.name ?? ''} onChangeText={(v) => setF({ ...f, name: v })} autoCapitalize="words" style={{ minWidth: 150 }} error={errors.name} /><Field label="Mobile number" value={f.phone ?? ''} onChangeText={(v) => setF({ ...f, phone: v })} keyboardType="phone-pad" maxLength={10} style={{ minWidth: 150 }} error={errors.phone} /></Row>
        <Field label="App password (optional, 8+ characters)" value={f.password ?? ''} onChangeText={(v) => setF({ ...f, password: v })} placeholder="Set one to give them an app login" error={errors.password} />
        <Muted>With a password, the customer can sign in to the AAYME app with this mobile number and password.</Muted>
        <Button small title="Add" loading={add.isPending} disabled={(f.name ?? '').trim().length < 2 || (f.phone ?? '').length !== 10 || !pwOk}
          onPress={() => { setErrors({}); add.mutate({ name: f.name.trim(), phone: f.phone, ...(f.password ? { password: f.password } : {}) }, { onError: (e) => setErrors(fieldErrors(e)) }); }} />
      </Card>
      <Field label="Search customers" value={find} onChangeText={setFind} placeholder="Name or phone number" />
      {q.isLoading ? <Loading /> : q.error ? <ErrorBox error={q.error} retry={q.refetch} /> : !q.data.customers.length ? <Empty text="No customers yet. Share your store QR code." /> :
        q.data.customers.map((c: any) => (
          <Card key={c.id}>
            <Row style={{ justifyContent: 'space-between' }}><Body style={{ fontWeight: '700' }}>{c.name}</Body>{c.has_app && <Chip label="On AAYME" tone="ok" />}</Row>
            <Muted>{c.phone} · {SOURCE[c.source] ?? c.source}</Muted>
            <Muted>{c.orders} {c.orders === 1 ? 'order' : 'orders'} · {inr(c.spent)}</Muted>
            <Row>
              <Button small variant="ghost" title="Call" onPress={() => Linking.openURL(`tel:${c.phone}`)} />
              <Button small variant="ghost" title="WhatsApp" onPress={() => Linking.openURL(`https://wa.me/91${c.phone}`)} />
              <Button small variant="ghost" title="Edit & dates" onPress={() => router.push({ pathname: '/store/occasions', params: { id: String(c.id) } })} />
              {!c.has_app && <Button small variant="ghost" title="Create login" onPress={() => setLoginFor(c.id)} />}
              {c.has_app && c.login_by_you && <Button small variant="ghost" title="Set password" onPress={() => setLoginFor(c.id)} />}
            </Row>
            {loginFor === c.id && <LoginBox c={c} onClose={() => setLoginFor(null)} />}
          </Card>
        ))}
    </Screen>
  );
}
