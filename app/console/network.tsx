import React, { useEffect, useState } from 'react';
import { fieldErrors, useGet, useSend } from '../../src/lib/hooks';
import { Alert } from '../../src/ui/alert';
import { PromptModal, usePrompt } from '../../src/ui/PromptModal';
import { Body, Button, Card, Chip, Empty, ErrorBox, Field, H2, inr, Loading, Muted, Row, Screen, Stat, Toggle } from '../../src/ui/kit';

type Tab = 'overview' | 'rates' | 'dues' | 'payouts' | 'owners';
const TABS: [Tab, string][] = [['overview', 'Overview'], ['rates', 'Rates'], ['dues', 'Dues to check'], ['payouts', 'Payouts'], ['owners', 'Customer owner']];

/** Admin: the customer network commission. Rates, what stores owe and have paid, owner withdrawals, and moving a customer to another owner. */
export default function AdminNetwork() {
  const [tab, setTab] = useState<Tab>('overview');
  const sum = useGet<any>('/admin/network/summary');
  return (
    <Screen onRefresh={sum.refetch} refreshing={sum.isRefetching}>
      <Row>{TABS.map(([v, l]) => <Chip key={v} label={l} active={tab === v} onPress={() => setTab(v)} />)}</Row>
      {tab === 'overview' && <Overview q={sum} />}
      {tab === 'rates' && <Rates />}
      {tab === 'dues' && <Dues />}
      {tab === 'payouts' && <Payouts />}
      {tab === 'owners' && <Owners />}
    </Screen>
  );
}

function Overview({ q }: { q: any }) {
  if (q.isLoading) return <Loading />;
  if (q.error) return <ErrorBox error={q.error} retry={q.refetch} />;
  const d = q.data;
  return (<>
    <Row style={{ alignItems: 'stretch' }}><Stat label="Cross-store orders" value={d.cross_store_orders} /><Stat label="Customers with an owner" value={d.owned_customers} /></Row>
    <Row style={{ alignItems: 'stretch' }}><Stat label="Company revenue" value={inr(d.company_revenue)} tone="ok" /><Stat label="Owner earnings" value={inr(d.owner_earnings)} /></Row>
    <Row style={{ alignItems: 'stretch' }}><Stat label="Dues collected" value={inr(d.dues_collected)} tone="ok" /><Stat label="Dues outstanding" value={inr(d.dues_outstanding)} tone={Number(d.dues_outstanding) > 0 ? 'warn' : undefined} /></Row>
    <Muted>Owner share waiting: {inr(d.owner_pending)} pending, {inr(d.owner_available)} available. {d.dues_to_check} payments to check, {d.payouts_to_send} payouts to send.</Muted>
    <H2>Stores that owe the most</H2>
    {!d.sellers_owing.length ? <Empty text="No store owes commission" /> : d.sellers_owing.map((s: any) => (
      <Card key={s.id}><Row style={{ justifyContent: 'space-between' }}><Body>{s.store ?? `Retailer ${s.id}`}</Body><Body style={{ fontWeight: '700' }}>{inr(s.outstanding)}</Body></Row></Card>
    ))}
  </>);
}

function Rates() {
  const q = useGet<any>('/admin/network/settings');
  const [f, setF] = useState<Record<string, string>>({});
  const [enabled, setEnabled] = useState(true);
  const [cat, setCat] = useState({ category: '', total_pct: '', owner_pct: '' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  useEffect(() => {
    if (q.data) { setEnabled(q.data.enabled); setF({ total_pct: String(q.data.total_pct), owner_pct: String(q.data.owner_pct), min_order: q.data.min_order, hold_days: String(q.data.hold_days), min_payout: q.data.min_payout }); }
  }, [q.data]);
  const save = useSend<any>('/admin/network/settings', { method: 'PUT', invalidate: ['/admin/network/settings'], success: 'Saved' });
  const saveCat = useSend<any>('/admin/network/rates', { method: 'PUT', invalidate: ['/admin/network/settings'], success: 'Saved', onDone: () => setCat({ category: '', total_pct: '', owner_pct: '' }) });
  const delCat = useSend<{ id: number }>((b) => `/admin/network/rates/${b.id}`, { method: 'DELETE', invalidate: ['/admin/network/settings'], success: 'Removed' });
  if (q.isLoading) return <Loading />;
  if (q.error) return <ErrorBox error={q.error} retry={q.refetch} />;
  const company = (Number(f.total_pct) - Number(f.owner_pct)).toFixed(2);
  return (<>
    <Card>
      <H2>Default rates</H2>
      <Toggle label="Network commission on" help="Off: new orders carry no commission. Orders already placed keep their rates." value={enabled} onChange={setEnabled} />
      <Row>
        <Field label="Total commission %" value={f.total_pct ?? ''} onChangeText={(v) => setF({ ...f, total_pct: v })} keyboardType="decimal-pad" style={{ minWidth: 120 }} error={errors.total_pct} />
        <Field label="Customer owner %" value={f.owner_pct ?? ''} onChangeText={(v) => setF({ ...f, owner_pct: v })} keyboardType="decimal-pad" style={{ minWidth: 120 }} error={errors.owner_pct} />
      </Row>
      <Muted>Company keeps {company}%. Charged on goods value without GST, delivery fee or refunds.</Muted>
      <Row>
        <Field label="Minimum order (₹)" value={f.min_order ?? ''} onChangeText={(v) => setF({ ...f, min_order: v })} keyboardType="decimal-pad" style={{ minWidth: 120 }} />
        <Field label="Hold days" value={f.hold_days ?? ''} onChangeText={(v) => setF({ ...f, hold_days: v })} keyboardType="number-pad" style={{ minWidth: 90 }} error={errors.hold_days} />
        <Field label="Minimum withdrawal (₹)" value={f.min_payout ?? ''} onChangeText={(v) => setF({ ...f, min_payout: v })} keyboardType="decimal-pad" style={{ minWidth: 120 }} />
      </Row>
      <Button title="Save" loading={save.isPending} onPress={() => { setErrors({}); save.mutate({ enabled, total_pct: Number(f.total_pct), owner_pct: Number(f.owner_pct), min_order: f.min_order, hold_days: Number(f.hold_days), min_payout: f.min_payout }, { onError: (e) => setErrors(fieldErrors(e)) }); }} />
    </Card>
    <Card>
      <H2>Category rates</H2>
      <Muted>A product in one of these categories uses this rate instead of the default.</Muted>
      {q.data.categories.map((c: any) => (
        <Row key={c.id} style={{ justifyContent: 'space-between' }}>
          <Body style={{ flex: 1 }}>{c.category}: {c.total_pct}% (owner {c.owner_pct}%, company {c.company_pct}%)</Body>
          <Button small variant="ghost" title="Remove" onPress={() => delCat.mutate({ id: c.id })} />
        </Row>
      ))}
      <Row>
        <Field label="Category" value={cat.category} onChangeText={(v) => setCat({ ...cat, category: v })} style={{ minWidth: 130 }} />
        <Field label="Total %" value={cat.total_pct} onChangeText={(v) => setCat({ ...cat, total_pct: v })} keyboardType="decimal-pad" style={{ minWidth: 80 }} />
        <Field label="Owner %" value={cat.owner_pct} onChangeText={(v) => setCat({ ...cat, owner_pct: v })} keyboardType="decimal-pad" style={{ minWidth: 80 }} />
      </Row>
      <Button small title="Save category rate" loading={saveCat.isPending} disabled={!cat.category.trim() || !cat.total_pct || !cat.owner_pct}
        onPress={() => saveCat.mutate({ category: cat.category.trim(), total_pct: Number(cat.total_pct), owner_pct: Number(cat.owner_pct) })} />
    </Card>
  </>);
}

function Dues() {
  const q = useGet<any>('/admin/network/dues-payments', { status: 'pending' });
  const inv = ['/admin/network/dues-payments', '/admin/network/summary'];
  const decide = useSend<{ id: number; d: 'confirm' | 'reject' }>((b) => `/admin/network/dues-payments/${b.id}/${b.d}`, { invalidate: inv });
  if (q.isLoading) return <Loading />;
  if (q.error) return <ErrorBox error={q.error} retry={q.refetch} />;
  if (!q.data.payments.length) return <Empty text="No payments to check" />;
  return q.data.payments.map((p: any) => (
    <Card key={p.id}>
      <Row style={{ justifyContent: 'space-between' }}><Body style={{ fontWeight: '700' }}>{p.seller_store}</Body><Body style={{ fontWeight: '700' }}>{inr(p.amount)}</Body></Row>
      <Muted>UTR {p.utr} · {new Date(p.created_at).toLocaleString()}</Muted>
      <Muted>Confirm only after you see this money in the company account.</Muted>
      <Row>
        <Button small title="Confirm" onPress={() => Alert.alert('Confirm payment', `${inr(p.amount)} · UTR ${p.utr}`, [{ text: 'Back', style: 'cancel' }, { text: 'Confirm', onPress: () => decide.mutate({ id: p.id, d: 'confirm' }) }])} />
        <Button small variant="danger" title="Reject" onPress={() => decide.mutate({ id: p.id, d: 'reject' })} />
      </Row>
    </Card>
  ));
}

function Payouts() {
  const q = useGet<any>('/admin/network/payouts', { status: 'requested' });
  const inv = ['/admin/network/payouts', '/admin/network/summary'];
  const paid = useSend<{ id: number; reference: string }>((b) => `/admin/network/payouts/${b.id}/paid`, { invalidate: inv, success: 'Marked as sent' });
  const reject = useSend<{ id: number; reason: string }>((b) => `/admin/network/payouts/${b.id}/reject`, { invalidate: inv, success: 'Rejected' });
  const prompt = usePrompt();
  if (q.isLoading) return <Loading />;
  if (q.error) return <ErrorBox error={q.error} retry={q.refetch} />;
  return (<>
    <PromptModal {...prompt.props} />
    {!q.data.payouts.length ? <Empty text="No withdrawals waiting" /> : q.data.payouts.map((p: any) => (
      <Card key={p.id}>
        <Row style={{ justifyContent: 'space-between' }}><Body style={{ fontWeight: '700' }}>{p.owner_store}</Body><Body style={{ fontWeight: '700' }}>{inr(p.amount)}</Body></Row>
        <Muted>Send to {p.upi_id}{Number(p.recovered) > 0 ? ` · ${inr(p.recovered)} already taken back for refunds` : ''}</Muted>
        <Row>
          <Button small title="Mark sent" onPress={() => prompt.ask({ title: `Sent ${inr(p.amount)} to ${p.upi_id}`, label: 'UTR / reference', minLength: 6, confirmLabel: 'Mark sent', onSubmit: (v) => paid.mutate({ id: p.id, reference: v.trim() }) })} />
          <Button small variant="danger" title="Reject" onPress={() => prompt.ask({ title: 'Reject withdrawal', label: 'Reason', minLength: 3, danger: true, confirmLabel: 'Reject', onSubmit: (v) => reject.mutate({ id: p.id, reason: v.trim() }) })} />
        </Row>
      </Card>
    ))}
  </>);
}

function Owners() {
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [reason, setReason] = useState('');
  const q = useGet<any>('/admin/network/owners', { phone }, phone.length === 10);
  const move = useSend<any>(() => `/admin/network/owners/${q.data?.customer.id}`, { method: 'PUT', invalidate: ['/admin/network/owners'], success: 'Owner changed', onDone: () => { setCode(''); setReason(''); } });
  return (<>
    <Field label="Customer mobile number" value={phone} onChangeText={setPhone} keyboardType="phone-pad" maxLength={10} />
    {phone.length === 10 && (q.isLoading ? <Loading /> : q.error ? <ErrorBox error={q.error} retry={q.refetch} /> : (
      <Card>
        <H2>{q.data.customer.name}</H2>
        <Muted>{q.data.owner ? `Owner: ${q.data.owner.store} (${q.data.owner.source.replace(/_/g, ' ')})` : 'No owner yet'}</Muted>
        {q.data.history.map((h: any, i: number) => <Muted key={i}>{new Date(h.at).toLocaleDateString()}: {h.from ?? 'none'} → {h.to} · {h.reason}</Muted>)}
        <Field label="New owner store code" value={code} onChangeText={setCode} autoCapitalize="characters" />
        <Field label="Reason (kept on record)" value={reason} onChangeText={setReason} />
        <Button title="Change owner" loading={move.isPending} disabled={code.trim().length < 4 || reason.trim().length < 5}
          onPress={() => move.mutate({ store_code: code.trim(), reason: reason.trim() })} />
      </Card>
    ))}
  </>);
}
