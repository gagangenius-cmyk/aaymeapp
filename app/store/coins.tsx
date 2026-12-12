import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { api } from '../../src/lib/api';
import { fieldErrors, useGet, useSend } from '../../src/lib/hooks';
import { colors } from '../../src/lib/theme';
import { AppText as Text } from '../../src/ui/AppText';
import { day } from '../../src/ui/OrderBits';
import { Body, Button, Card, Chip, Empty, ErrorBox, Field, H2, inr, Loading, Muted, Notice, Row, Screen, Section, Tabs, Toggle } from '../../src/ui/kit';

const TABS = [['code', 'Take a code'], ['rules', 'Coin settings'], ['activity', 'Activity']] as const;
const STATUS: Record<string, [string, 'ok' | 'warn' | 'danger' | undefined]> = { pending: ['On hold', 'warn'], available: ['Ready', 'ok'], expired: ['Expired', undefined], reversed: ['Reversed', 'danger'] };

/** A Sub Retailer shows a 6-digit code at the counter: look it up, then take the coins off the bill. */
function TakeCode() {
  const [code, setCode] = useState('');
  const [found, setFound] = useState<any>(null);
  const [note, setNote] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<any>(null);
  async function look() {
    setBusy(true); setErr(null); setFound(null); setDone(null);
    try { setFound(await api(`/store/coins/redeem/${code}`)); } catch (e: any) { setErr(e.message); } finally { setBusy(false); }
  }
  const take = useSend<any>('/store/coins/redeem', { invalidate: ['/store/coins/activity'], silent: true, onDone: (r) => { setDone(r); setFound(null); setCode(''); setNote(''); } });
  return (
    <>
      <Muted>Your Sub Retailer makes a code in their app when they buy from you. Enter it here, then take the amount off their bill.</Muted>
      <Field label="6-digit coin code" value={code} onChangeText={(v) => { setCode(v.replace(/\D/g, '')); setFound(null); setErr(null); }} keyboardType="number-pad" maxLength={6} />
      <Button title="Check code" loading={busy} disabled={code.length !== 6} onPress={look} />
      {!!err && <Notice>{err}</Notice>}
      {found && (
        <Card style={{ gap: 8, borderColor: colors.ok, borderWidth: 1.5 }}>
          <Muted>{found.holder_shop}</Muted>
          <Text style={{ fontSize: 28, fontWeight: '800', color: colors.text }}>{inr(found.value)}</Text>
          <Body>{`${found.coins} coins. Take this amount off their bill.`}</Body>
          <Field label="Bill number or note (optional)" value={note} onChangeText={setNote} />
          <Button title={`Take ${inr(found.value)} off the bill`} loading={take.isPending} onPress={() => take.mutate({ code, ...(note.trim() ? { note: note.trim() } : {}) })} />
        </Card>
      )}
      {done && <Notice tone="ok">{`Done: ${done.coins} coins (${inr(done.value)}) used by ${done.holder_shop}.`}</Notice>}
    </>
  );
}

function Rules() {
  const q = useGet<any>('/store/coins/rules');
  const [on, setOn] = useState(false);
  const [f, setF] = useState<Record<string, string>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState<string | null>(null);
  useEffect(() => {
    const r = q.data?.rules; if (!r) return;
    setOn(r.enabled);
    setF({ coins_per_100: String(r.coins_per_100), coin_value: String(r.coin_value), hold_days: String(r.hold_days), expiry_days: r.expiry_days == null ? '' : String(r.expiry_days), min_redeem_coins: String(r.min_redeem_coins) });
  }, [q.data]);
  const save = useSend<any>('/store/coins/rules', { method: 'PUT', invalidate: ['/store/coins/rules', '/store/subs', '/store/dashboard'], success: 'Coin settings saved' });
  if (q.isLoading) return <Loading />;
  if (q.error) return <ErrorBox error={q.error} retry={q.refetch} />;
  const per100 = Number(f.coins_per_100 || 0); const value = Number(f.coin_value || 0);
  const example = Math.floor(1000 * per100 / 100);
  const set = (k: string) => (v: string) => setF((s) => ({ ...s, [k]: v }));
  return (
    <>
      <Toggle label="Give coins to my Sub Retailers" help="When their customers buy from your shop online, they earn coins they can spend only at your shop." value={on} onChange={setOn} />
      <Row>
        <Field label="Coins per ₹100 of sale" value={f.coins_per_100 ?? ''} onChangeText={set('coins_per_100')} keyboardType="number-pad" style={{ minWidth: 140 }} error={errors.coins_per_100} />
        <Field label="Value of 1 coin (₹)" value={f.coin_value ?? ''} onChangeText={set('coin_value')} keyboardType="decimal-pad" style={{ minWidth: 130 }} error={errors.coin_value} />
      </Row>
      {per100 > 0 && value > 0 && <Notice tone="info">{`Example: a ₹1,000 sale gives ${example} coins, worth ${inr(example * value)} at your shop.`}</Notice>}
      <Row>
        <Field label="Hold days (returns window)" value={f.hold_days ?? ''} onChangeText={set('hold_days')} keyboardType="number-pad" style={{ minWidth: 140 }} error={errors.hold_days} />
        <Field label="Expire after days (blank = never)" value={f.expiry_days ?? ''} onChangeText={set('expiry_days')} keyboardType="number-pad" style={{ minWidth: 140 }} error={errors.expiry_days} />
      </Row>
      <Field label="Least coins spent at a time" value={f.min_redeem_coins ?? ''} onChangeText={set('min_redeem_coins')} keyboardType="number-pad" error={errors.min_redeem_coins} />
      <Muted>Coins are only given after the order is delivered and paid, and go back if you refund it. To stop a product from giving coins, open it in Products and switch off "Gives coins".</Muted>
      {!!msg && <Notice>{msg}</Notice>}
      <Button title="Save coin settings" loading={save.isPending} onPress={() => {
        setErrors({}); setMsg(null);
        save.mutate({ enabled: on, coins_per_100: Number(f.coins_per_100), coin_value: f.coin_value, hold_days: Number(f.hold_days || 0), expiry_days: f.expiry_days?.trim() ? Number(f.expiry_days) : null, min_redeem_coins: Number(f.min_redeem_coins || 1) },
          { onError: (e: any) => { setErrors(fieldErrors(e)); setMsg(e.message); } });
      }} />
    </>
  );
}

function Activity() {
  const q = useGet<any>('/store/coins/activity');
  if (q.isLoading) return <Loading />;
  if (q.error) return <ErrorBox error={q.error} retry={q.refetch} />;
  const t = q.data.totals;
  return (
    <>
      <Row style={{ flexWrap: 'nowrap', alignItems: 'stretch' }}>
        <Card style={{ flex: 1 }}><Muted>Coins given</Muted><H2>{String(t.given)}</H2><Muted>{`${t.pending} on hold`}</Muted></Card>
        <Card style={{ flex: 1 }}><Muted>Used at your counter</Muted><H2>{String(t.redeemed)}</H2><Muted>{inr(t.redeemed_value)}</Muted></Card>
      </Row>
      <Section title="Coins given" />
      {!q.data.earned.length ? <Empty text="No coins given yet." /> : q.data.earned.map((e: any) => (
        <Card key={`e${e.id}`}>
          <Row style={{ justifyContent: 'space-between', flexWrap: 'nowrap' }}>
            <View style={{ flex: 1 }}><Body style={{ fontWeight: '700' }}>{e.holder_shop}</Body><Muted>{`Order #${e.order_id} · ${inr(e.base)} · ${day(e.created_at)}`}</Muted></View>
            <View style={{ alignItems: 'flex-end', gap: 4 }}><Body style={{ fontWeight: '800' }}>{`+${e.coins}`}</Body><Chip label={STATUS[e.status]?.[0] ?? e.status} tone={STATUS[e.status]?.[1]} /></View>
          </Row>
        </Card>
      ))}
      <Section title="Used at your counter" />
      {!q.data.redeemed.length ? <Empty text="No coins used yet." /> : q.data.redeemed.map((r: any) => (
        <Card key={`r${r.id}`}>
          <Row style={{ justifyContent: 'space-between', flexWrap: 'nowrap' }}>
            <View style={{ flex: 1 }}><Body style={{ fontWeight: '700' }}>{r.holder_shop}</Body><Muted>{`${day(r.redeemed_at)}${r.note ? ` · ${r.note}` : ''}`}</Muted></View>
            <View style={{ alignItems: 'flex-end' }}><Body style={{ fontWeight: '800' }}>{`−${r.coins}`}</Body><Muted>{inr(r.value)}</Muted></View>
          </Row>
        </Card>
      ))}
    </>
  );
}

/** Main Retailer: coin codes at the counter, coin settings, and what was given and used. */
export default function StoreCoins() {
  const [tab, setTab] = useState<string>('code');
  return (
    <Screen>
      <Tabs options={TABS} value={tab} onChange={setTab} />
      {tab === 'code' ? <TakeCode /> : tab === 'rules' ? <Rules /> : <Activity />}
    </Screen>
  );
}
