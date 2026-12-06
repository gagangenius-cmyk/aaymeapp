import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView } from 'react-native';
import { Link } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { api } from '../../src/lib/api';
import { useAuth } from '../../src/lib/auth';
import { colors } from '../../src/lib/theme';
import { Body, Button, Field, H1, Muted } from '../../src/ui/kit';

/**
 * Forgot password, for every account (customer, retailer, distributor...): a 6-digit code is emailed to the address on the account,
 * then the code and a new password sign them in. An account without an email cannot get a code: the store that made the
 * customer's login can set a new password for them, others ask support.
 */
export default function ForgotPassword() {
  const { signIn } = useAuth();
  const [identifier, setIdentifier] = useState('');
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ text: string; ok?: boolean } | null>(null);

  async function request() {
    setBusy(true); setMsg(null);
    try {
      await api('/auth/otp/request', { auth: false, body: { identifier: identifier.trim(), purpose: 'reset' } });
      setSent(true);
      setMsg({ text: 'If this account has an email address, a 6-digit code was sent to it. Check your inbox (and spam).', ok: true });
    } catch (e) { setMsg({ text: (e as Error).message }); } finally { setBusy(false); }
  }

  async function reset() {
    if (password !== confirm) return setMsg({ text: 'The two passwords do not match' });
    setBusy(true); setMsg(null);
    try {
      const r = await api<any>('/auth/otp/verify', { auth: false, body: { identifier: identifier.trim(), purpose: 'reset', code, new_password: password } });
      await signIn({ id: r.id, role: r.role, access_token: r.access_token, refresh_token: r.refresh_token });
    } catch (e) { setMsg({ text: (e as Error).message }); } finally { setBusy(false); }
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={{ padding: 24, gap: 14, flexGrow: 1, justifyContent: 'center' }} keyboardShouldPersistTaps="handled">
          <H1>Forgot password</H1>
          <Muted>Enter your mobile number or email. We email a code to the address on your account.</Muted>
          <Field label="Mobile number or email" value={identifier} onChangeText={(v) => { setIdentifier(v); setSent(false); }} placeholder="10-digit mobile or you@example.com" editable={!busy} />
          {sent && <>
            <Field label="6-digit code" value={code} onChangeText={(v) => setCode(v.replace(/\D/g, ''))} keyboardType="number-pad" maxLength={6} />
            <Field label="New password (8+ characters)" value={password} onChangeText={setPassword} secureTextEntry />
            <Field label="Confirm new password" value={confirm} onChangeText={setConfirm} secureTextEntry />
          </>}
          {msg && <Body style={{ color: msg.ok ? colors.cyan : colors.danger, fontSize: 13 }}>{msg.text}</Body>}
          {sent
            ? <Button title="Set new password & sign in" onPress={reset} loading={busy} disabled={code.length !== 6 || password.length < 8 || !confirm} />
            : <Button title="Email me a code" onPress={request} loading={busy} disabled={identifier.trim().length < 5} />}
          {sent && <Button variant="ghost" title="Send the code again" onPress={request} disabled={busy} />}
          <Muted>No email on your account? If a store made your login, ask them to set a new password for you. Otherwise contact AAYME support.</Muted>
          <Link href="/(auth)/login" style={{ color: colors.cyan, fontWeight: '700', textAlign: 'center' }}>Back to sign in</Link>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
