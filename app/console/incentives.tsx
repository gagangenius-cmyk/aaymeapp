import React, { useEffect, useState } from 'react';
import { fieldErrors, useGet, useSend } from '../../src/lib/hooks';
import { Alert } from '../../src/ui/alert';
import { PromptModal, usePrompt } from '../../src/ui/PromptModal';
import { Body, Button, Card, Chip, Empty, ErrorBox, Field, H2, inr, Loading, Muted, Row, Screen, Stat, Tabs } from '../../src/ui/kit';
import { when } from '../../src/ui/OrderBits';

type Tab = 'overview' | 'dues' | 'payouts' | 'ledger' | 'settings';
const TABS: [Tab, string][] = [['overview', 'Overview'], ['dues', 'Dues to check'], ['payouts', 'Payouts'], ['ledger', 'Incentives'], ['settings', 'Settings']];

/** Admin: partner incentives. What promotion owners owe and have paid, partner withdrawals, the ledger (with reversal of disputed ones), and the rules. */
export default function AdminIncentives() {
  const [tab, setTab] = useState<Tab>('overview');
  const sum = useGet<any>('/admin/incentives/summary');
  return (
    <Screen onRefresh={sum.refetch} refreshing={sum.isRefetching}>
      <Tabs options={TABS} value={tab} onChange={setTab} />
      {tab === 'overview' && <Overview q={sum} />}
      {tab === 'dues' && <Dues />}
      {tab === 'payouts' && <Payouts />}
      {tab === 'ledger' && <Ledger />}
      {tab === 'settings' && <Settings />}
    </Screen>
  );
}

function Overview({ q }: { q: any }) {
  if (q.isLoading) return <Loading />;
  if (q.error) return <ErrorBox error={q.error} retry={q.refetch} />;
  const d = q.data;
  return (<>
    <Row style={{ alignItems: 'stretch' }}><Stat label="Incentives" value={d.incentives} /><Stat label="App orders on the way" value={d.open_orders} /></Row>
    <Row style={{ alignItems: 'stretch' }}><Stat label="Total earned by partners" value={inr(d.total)} tone="ok" /><Stat label="Reversed" value={inr(d.reversed)} /></Row>
    <Row style={{ alignItems: 'stretch' }}><Stat label="Dues collected" value={inr(d.dues_collected)} tone="ok" /><Stat label="Dues outstanding" value={inr(d.dues_outstanding)} tone={Number(d.dues_outstanding) > 0 ? 'warn' : undefined} /></Row>
    <Muted>{`From app orders: ${d.from_orders} · from leads: ${d.from_leads}. Waiting: ${inr(d.pending)} pending, ${inr(d.available)} available. ${d.dues_to_check} payments to check, ${d.payouts_to_send} payouts to send.`}</Muted>
    <H2>Shops that owe the most</H2>
    {!d.owners_owing.length ? <Empty text="No shop owes incentives" /> : d.owners_owing.map((s: any) => (
      <Card key={s.id}><Row style={{ justifyContent: 'space-between' }}><Body>{s.store ?? `Retailer ${s.id}`}</Body><Body style={{ fontWeight: '700' }}>{inr(s.outstanding)}</Body></Row></Card>
    ))}
  </>);
}

function Dues() {
  const q = useGet<any>('/admin/incentives/dues-payments', { status: 'pending' });
  const inv = ['/admin/incentives/dues-payments', '/admin/incentives/summary'];
  const decide = useSend<{ id: number; d: 'confirm' | 'reject' }>((b) => `/admin/incentives/dues-payments/${b.id}/${b.d}`, { invalidate: inv });
  if (q.isLoading) return <Loading />;
  if (q.error) return <ErrorBox error={q.error} retry={q.refetch} />;
  if (!q.data.payments.length) return <Empty text="No payments to check" />;
  return q.data.payments.map((p: any) => (
    <Card key={p.id}>
      <Row style={{ justifyContent: 'space-between' }}><Body style={{ fontWeight: '700' }}>{p.owner_shop}</Body><Body style={{ fontWeight: '700' }}>{inr(p.amount)}</Body></Row>
      <Muted>{`UTR ${p.utr} · ${when(p.created_at)}`}</Muted>
      <Muted>Confirm only after you see this money in the company account.</Muted>
      <Row>
        <Button small title="Confirm" onPress={() => Alert.alert('Confirm payment', `${inr(p.amount)} · UTR ${p.utr}`, [{ text: 'Back', style: 'cancel' }, { text: 'Confirm', onPress: () => decide.mutate({ id: p.id, d: 'confirm' }) }])} />
        <Button small variant="danger" title="Reject" onPress={() => decide.mutate({ id: p.id, d: 'reject' })} />
      </Row>
    </Card>
  ));
}

function Payouts() {
  const q = useGet<any>('/admin/incentives/payouts', { status: 'requested' });
  const inv = ['/admin/incentives/payouts', '/admin/incentives/summary'];
  const paid = useSend<{ id: number; reference: string }>((b) => `/admin/incentives/payouts/${b.id}/paid`, { invalidate: inv, success: 'Marked as sent' });
  const reject = useSend<{ id: number; reason: string }>((b) => `/admin/incentives/payouts/${b.id}/reject`, { invalidate: inv, success: 'Rejected' });
  const prompt = usePrompt();
  if (q.isLoading) return <Loading />;
  if (q.error) return <ErrorBox error={q.error} retry={q.refetch} />;
  return (<>
    <PromptModal {...prompt.props} />
    {!q.data.payouts.length ? <Empty text="No withdrawals waiting" /> : q.data.payouts.map((p: any) => (
      <Card key={p.id}>
        <Row style={{ justifyContent: 'space-between' }}><Body style={{ fontWeight: '700' }}>{p.partner_shop}</Body><Body style={{ fontWeight: '700' }}>{inr(p.amount)}</Body></Row>
        <Muted>{`Send to ${p.upi_id}${Number(p.recovered) > 0 ? ` · ${inr(p.recovered)} already taken back for refunds` : ''}`}</Muted>
        <Row>
          <Button small title="Mark sent" onPress={() => prompt.ask({ title: `Sent ${inr(p.amount)} to ${p.upi_id}`, label: 'UTR / reference', minLength: 6, confirmLabel: 'Mark sent', onSubmit: (v) => paid.mutate({ id: p.id, reference: v.trim() }) })} />
          <Button small variant="danger" title="Reject" onPress={() => prompt.ask({ title: 'Reject withdrawal', label: 'Reason', minLength: 3, danger: true, confirmLabel: 'Reject', onSubmit: (v) => reject.mutate({ id: p.id, reason: v.trim() }) })} />
        </Row>
      </Card>
    ))}
  </>);
}

const STATUS: Record<string, 'ok' | 'warn' | 'danger' | undefined> = { pending: 'warn', available: 'ok', in_payout: 'warn', reversed: 'danger' };
function Ledger() {
  const [status, setStatus] = useState<'' | 'pending' | 'available' | 'reversed'>('');
  const q = useGet<any>('/admin/incentives/ledger', status ? { status } : undefined);
  const inv = ['/admin/incentives/ledger', '/admin/incentives/summary'];
  const reverse = useSend<{ id: number; reason: string }>((b) => `/admin/incentives/${b.id}/reverse`, { invalidate: inv, success: 'Reversed' });
  const prompt = usePrompt();
  return (<>
    <PromptModal {...prompt.props} />
    <Row>
      {([['', 'All'], ['pending', 'Pending'], ['available', 'Available'], ['reversed', 'Reversed']] as const).map(([k, label]) => <Chip key={k} label={label} active={status === k} onPress={() => setStatus(k)} />)}
    </Row>
    {q.isLoading ? <Loading /> : q.error ? <ErrorBox error={q.error} retry={q.refetch} /> : !q.data.incentives.length ? <Empty text="No incentives" /> : q.data.incentives.map((r: any) => (
      <Card key={r.id}>
        <Row style={{ justifyContent: 'space-between' }}><Body style={{ fontWeight: '700', flex: 1 }}>{`${r.partner_shop ?? ''} ← ${r.owner_shop ?? ''}`}</Body><Body style={{ fontWeight: '700' }}>{inr(r.amount)}</Body></Row>
        <Muted>{`${r.source === 'order' ? `App order #${r.order_id}` : `Lead #${r.lead_id}`} · ${r.promotion ?? ''} · ${r.customer ?? ''} · ${when(r.created_at)} · ${r.txn_id}`}</Muted>
        <Row style={{ justifyContent: 'space-between' }}>
          <Chip label={r.status} tone={STATUS[r.status]} />
          {!r.paid_out && r.status !== 'reversed' && (
            <Button small variant="danger" title="Reverse" onPress={() => prompt.ask({ title: `Reverse ${inr(r.amount)}`, label: 'Reason (the partner sees it)', minLength: 3, danger: true, confirmLabel: 'Reverse', onSubmit: (v) => reverse.mutate({ id: r.id, reason: v.trim() }) })} />
          )}
        </Row>
      </Card>
    ))}
  </>);
}

function Settings() {
  const q = useGet<any>('/admin/incentives/settings');
  const [f, setF] = useState({ hold_days: '', min_payout: '' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  useEffect(() => { if (q.data) setF({ hold_days: String(q.data.hold_days), min_payout: String(q.data.min_payout) }); }, [q.data]);
  const save = useSend<any>('/admin/incentives/settings', { method: 'PUT', invalidate: ['/admin/incentives/settings'], success: 'Saved' });
  if (q.isLoading) return <Loading />;
  if (q.error) return <ErrorBox error={q.error} retry={q.refetch} />;
  return (
    <Card>
      <H2>Incentive rules</H2>
      <Muted>Each promotion sets its own incentive. These apply to all: how long an incentive waits for returns, and the smallest UPI withdrawal.</Muted>
      <Row>
        <Field label="Hold days" value={f.hold_days} onChangeText={(v) => setF({ ...f, hold_days: v })} keyboardType="number-pad" style={{ minWidth: 90 }} error={errors.hold_days} />
        <Field label="Minimum withdrawal (₹)" value={f.min_payout} onChangeText={(v) => setF({ ...f, min_payout: v })} keyboardType="decimal-pad" style={{ minWidth: 120 }} error={errors.min_payout} />
      </Row>
      <Button title="Save" loading={save.isPending} onPress={() => { setErrors({}); save.mutate({ hold_days: Number(f.hold_days), min_payout: f.min_payout }, { onError: (e) => setErrors(fieldErrors(e)) }); }} />
    </Card>
  );
}
