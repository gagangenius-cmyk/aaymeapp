import React, { useState } from 'react';
import { useRouter } from 'expo-router';
import { useGet, useSend } from '../../src/lib/hooks';
import { PromptModal, usePrompt } from '../../src/ui/PromptModal';
import { Body, Button, Card, Chip, Empty, ErrorBox, Field, H2, inr, Loading, Muted, Row, Screen, Stat, Tabs } from '../../src/ui/kit';
import { day } from '../../src/ui/OrderBits';

type Tab = 'overview' | 'retailers' | 'listings' | 'promotions' | 'fraud' | 'pincodes' | 'performance';
const TABS: [Tab, string][] = [['overview', 'Overview'], ['retailers', 'Retailers'], ['listings', 'Listings'], ['promotions', 'Promotions'], ['fraud', 'Fraud checks'], ['pincodes', 'Pincodes'], ['performance', 'Performance']];
const PERIODS: [number, string][] = [[7, '7 days'], [30, '30 days'], [90, '90 days']];

/** Admin: the business network. Numbers, retailers and their hierarchy, listings, promotions, fraud signals and reports. */
export default function AdminBusiness() {
  const [tab, setTab] = useState<Tab>('overview');
  const [days, setDays] = useState(30);
  const withDays = ['overview', 'fraud', 'pincodes', 'performance'].includes(tab);
  return (
    <Screen>
      <Tabs options={TABS} value={tab} onChange={setTab} />
      {withDays && <Row>{PERIODS.map(([d, l]) => <Chip key={d} label={l} active={days === d} onPress={() => setDays(d)} />)}</Row>}
      {tab === 'overview' && <Overview days={days} />}
      {tab === 'retailers' && <Retailers />}
      {tab === 'listings' && <Listings />}
      {tab === 'promotions' && <Promotions />}
      {tab === 'fraud' && <Fraud days={days} />}
      {tab === 'pincodes' && <Pincodes days={days} />}
      {tab === 'performance' && <Performance days={days} />}
    </Screen>
  );
}

function Overview({ days }: { days: number }) {
  const router = useRouter();
  const q = useGet<any>('/admin/business/overview', { days });
  const run = useSend<any>('/admin/business/alerts/run', { success: 'Alerts sent' });
  if (q.isLoading) return <Loading />;
  if (q.error) return <ErrorBox error={q.error} retry={q.refetch} />;
  const d = q.data;
  return (<>
    <Row style={{ alignItems: 'stretch' }}><Stat label="Retailers" value={d.retailers} /><Stat label="Sub Retailers" value={d.sub_retailers} /></Row>
    <Row style={{ alignItems: 'stretch' }}><Stat label="Active listings" value={d.listings} /><Stat label="Active promotions" value={d.active_promotions} /></Row>
    <Row style={{ alignItems: 'stretch' }}><Stat label="Leads" value={d.leads} /><Stat label="Lead conversion" value={`${d.lead_conversion_pct}%`} tone="ok" /></Row>
    <Row style={{ alignItems: 'stretch' }}><Stat label="App orders by partners" value={d.app_orders} /><Stat label="Partner incentives" value={inr(d.incentives)} tone="ok" /></Row>
    <Row style={{ alignItems: 'stretch' }}><Stat label="Coins given" value={d.coins_issued} /><Stat label="Coins used" value={d.coins_redeemed} /></Row>
    <Muted>{`${d.services} services · ${d.hidden_listings} listings taken down · ${d.partner_shops} shops promoting others · ${d.app_orders_earned} app orders completed (${inr(d.app_order_goods)})`}</Muted>
    <Card>
      <H2>Needs attention</H2>
      <Row style={{ justifyContent: 'space-between' }}><Body>{`Open disputes: ${d.open_disputes}`}</Body><Button small variant="ghost" title="Open" onPress={() => router.push('/console/disputes')} /></Row>
      <Row style={{ justifyContent: 'space-between' }}><Body>{`Incentive payments to check: ${d.dues_to_check} · payouts to send: ${d.payouts_to_send}`}</Body><Button small variant="ghost" title="Open" onPress={() => router.push('/console/incentives')} /></Row>
      <Body>{`Retailers with rewards on hold: ${d.reward_holds}`}</Body>
    </Card>
    <Card>
      <H2>Automatic reminders</H2>
      <Muted>Every morning shops get reminders: leads waiting for a call, leads and offers about to end, partners waiting for payment, incentive ready to withdraw, coins about to expire. Each goes once.</Muted>
      <Button small variant="ghost" title="Send today’s reminders now" loading={run.isPending} onPress={() => run.mutate({})} />
    </Card>
  </>);
}

function Retailers() {
  const router = useRouter();
  const [text, setText] = useState('');
  const [role, setRole] = useState<'' | 'main' | 'sub'>('');
  const [held, setHeld] = useState(false);
  const q = useGet<any>('/admin/business/retailers', { ...(text.trim().length >= 2 ? { q: text.trim() } : {}), ...(role ? { role } : {}), ...(held ? { held: 1 } : {}) });
  return (<>
    <Field label="Search shop, owner, phone, code or pincode" value={text} onChangeText={setText} />
    <Row>
      <Chip label="All" active={!role && !held} onPress={() => { setRole(''); setHeld(false); }} />
      <Chip label="Main Retailers" active={role === 'main'} onPress={() => setRole('main')} />
      <Chip label="Sub Retailers" active={role === 'sub'} onPress={() => setRole('sub')} />
      <Chip label="On hold" active={held} tone="warn" onPress={() => setHeld(!held)} />
    </Row>
    {q.isLoading ? <Loading /> : q.error ? <ErrorBox error={q.error} retry={q.refetch} /> : !q.data.retailers.length ? <Empty text="No retailers" /> : q.data.retailers.map((r: any) => (
      <Card key={r.id} onPress={() => router.push({ pathname: '/console/business-retailer', params: { id: String(r.id) } })}>
        <Row style={{ justifyContent: 'space-between' }}>
          <Body style={{ fontWeight: '700', flex: 1 }}>{r.shop}</Body>
          {!r.is_active && <Chip label="Blocked" tone="danger" />}
          {!!r.held && <Chip label="Rewards on hold" tone="warn" />}
        </Row>
        <Muted>{`${r.owner} · ${r.phone} · ${r.code} · ${r.pincode ?? ''}`}</Muted>
        <Muted>{r.role === 'sub' ? `Sub Retailer of ${r.parent?.shop ?? ''}` : r.subs > 0 ? `Main Retailer · ${r.subs} Sub Retailers` : 'Retailer'}</Muted>
      </Card>
    ))}
  </>);
}

function Listings() {
  const [text, setText] = useState('');
  const [hidden, setHidden] = useState(false);
  const q = useGet<any>('/admin/business/listings', { ...(text.trim().length >= 2 ? { q: text.trim() } : {}), ...(hidden ? { hidden: 1 } : {}) });
  const inv = ['/admin/business/listings'];
  const hide = useSend<{ id: number; reason: string }>((b) => `/admin/business/listings/${b.id}/hide`, { invalidate: inv, success: 'Taken down' });
  const unhide = useSend<{ id: number }>((b) => `/admin/business/listings/${b.id}/unhide`, { invalidate: inv, success: 'Allowed again' });
  const prompt = usePrompt();
  return (<>
    <PromptModal {...prompt.props} />
    <Field label="Search product, category or shop" value={text} onChangeText={setText} />
    <Row><Chip label="Newest" active={!hidden} onPress={() => setHidden(false)} /><Chip label="Taken down" active={hidden} tone="danger" onPress={() => setHidden(true)} /></Row>
    {q.isLoading ? <Loading /> : q.error ? <ErrorBox error={q.error} retry={q.refetch} /> : !q.data.listings.length ? <Empty text="No listings" /> : q.data.listings.map((p: any) => (
      <Card key={p.id}>
        <Row style={{ justifyContent: 'space-between' }}><Body style={{ fontWeight: '700', flex: 1 }}>{p.name}</Body><Body style={{ fontWeight: '700' }}>{inr(p.price)}</Body></Row>
        <Muted>{`${p.kind === 'service' ? 'Service' : 'Product'}${p.category ? ` · ${p.category}` : ''} · ${p.shop} · ${p.pincode ?? ''} · ${day(p.created_at)}`}</Muted>
        {p.hidden_reason ? (<>
          <Muted>{`Taken down: ${p.hidden_reason}`}</Muted>
          <Button small variant="ghost" title="Allow again" onPress={() => unhide.mutate({ id: p.id })} />
        </>) : (
          <Button small variant="danger" title="Take down" onPress={() => prompt.ask({ title: `Take down ${p.name}`, label: 'Reason (the shop sees it)', minLength: 3, danger: true, confirmLabel: 'Take down', onSubmit: (v) => hide.mutate({ id: p.id, reason: v.trim() }) })} />
        )}
      </Card>
    ))}
  </>);
}

function Promotions() {
  const [status, setStatus] = useState<'active' | 'paused' | 'ended'>('active');
  const [pin, setPin] = useState('');
  const pinOk = /^\d{6}$/.test(pin.trim());
  const q = useGet<any>('/admin/business/promotions', { status, ...(pinOk ? { pincode: pin.trim() } : {}) });
  const inv = ['/admin/business/promotions', '/admin/business/overview'];
  const setP = useSend<{ id: number; status: string; reason: string }>((b) => `/admin/business/promotions/${b.id}/status`, { invalidate: inv });
  const pausePin = useSend<{ reason: string }>(`/admin/business/pincodes/${pin.trim()}/pause-promotions`, { invalidate: inv });
  const prompt = usePrompt();
  const ask = (title: string, fn: (reason: string) => void, danger = false) => prompt.ask({ title, label: 'Reason (the shop sees it)', minLength: 3, danger, confirmLabel: 'Confirm', onSubmit: (v) => fn(v.trim()) });
  return (<>
    <PromptModal {...prompt.props} />
    <Row>{(['active', 'paused', 'ended'] as const).map((s) => <Chip key={s} label={s === 'active' ? 'Running' : s === 'paused' ? 'Paused' : 'Ended'} active={status === s} onPress={() => setStatus(s)} />)}</Row>
    <Field label="Pincode" value={pin} onChangeText={setPin} keyboardType="number-pad" maxLength={6} placeholder="Show offers for one pincode" />
    {pinOk && status === 'active' && <Button small variant="danger" title={`Pause all offers in ${pin.trim()}`} onPress={() => ask(`Pause every running offer in ${pin.trim()}`, (reason) => pausePin.mutate({ reason }), true)} />}
    {q.isLoading ? <Loading /> : q.error ? <ErrorBox error={q.error} retry={q.refetch} /> : !q.data.promotions.length ? <Empty text="No promotions" /> : q.data.promotions.map((p: any) => (
      <Card key={p.id}>
        <Row style={{ justifyContent: 'space-between' }}><Body style={{ fontWeight: '700', flex: 1 }}>{p.title}</Body><Body style={{ fontWeight: '700' }}>{inr(p.price)}</Body></Row>
        <Muted>{`${p.owner_shop ?? ''} · ${p.pincode} · ${p.target}${p.valid_until ? ` · till ${day(p.valid_until)}` : ''}`}</Muted>
        <Muted>{`Partners ${p.partners} · leads ${p.leads} · sold ${p.won} · app orders ${p.app_orders} · incentive ${inr(p.lead_incentive)} lead / ${inr(p.sale_incentive)} sale`}</Muted>
        {p.status !== 'ended' && (
          <Row>
            {p.status === 'active'
              ? <Button small variant="ghost" title="Pause" onPress={() => ask(`Pause ${p.title}`, (reason) => setP.mutate({ id: p.id, status: 'paused', reason }))} />
              : <Button small variant="ghost" title="Run again" onPress={() => ask(`Run ${p.title} again`, (reason) => setP.mutate({ id: p.id, status: 'active', reason }))} />}
            <Button small variant="danger" title="End" onPress={() => ask(`End ${p.title}`, (reason) => setP.mutate({ id: p.id, status: 'ended', reason }), true)} />
          </Row>
        )}
      </Card>
    ))}
  </>);
}

const SEV: Record<string, 'danger' | 'warn' | undefined> = { high: 'danger', medium: 'warn', low: undefined };
function Fraud({ days }: { days: number }) {
  const router = useRouter();
  const q = useGet<any>('/admin/business/fraud', { days });
  if (q.isLoading) return <Loading />;
  if (q.error) return <ErrorBox error={q.error} retry={q.refetch} />;
  return (<>
    <Muted>These are patterns worth a look, not proof. Open the shop to see its numbers, put its rewards on hold, or block it.</Muted>
    {!q.data.flags.length ? <Empty text="Nothing unusual in this period" /> : q.data.flags.map((f: any, i: number) => (
      <Card key={`${f.type}${i}`}>
        <Row style={{ justifyContent: 'space-between' }}><Body style={{ fontWeight: '700', flex: 1 }}>{f.title}</Body><Chip label={f.severity} tone={SEV[f.severity]} /></Row>
        <Muted>{f.detail}</Muted>
        {f.refs?.length > 0 && <Muted>{`Refs: ${f.refs.slice(0, 8).join(', ')}`}</Muted>}
        <Row>{f.retailers.map((r: any) => <Chip key={r.id} label={r.shop ?? `#${r.id}`} onPress={() => router.push({ pathname: '/console/business-retailer', params: { id: String(r.id) } })} />)}</Row>
      </Card>
    ))}
  </>);
}

function Pincodes({ days }: { days: number }) {
  const [find, setFind] = useState('');
  const q = useGet<any>('/admin/business/pincodes', { days });
  if (q.isLoading) return <Loading />;
  if (q.error) return <ErrorBox error={q.error} retry={q.refetch} />;
  const rows = q.data.pincodes.filter((p: any) => !find.trim() || p.pincode.startsWith(find.trim()) || (p.district ?? '').toLowerCase().includes(find.trim().toLowerCase()));
  return (<>
    <Field label="Find pincode or district" value={find} onChangeText={setFind} />
    <Muted>Offers, leads and sales count in the pincode of the shop that made the offer. Partner joins count where the partner shop is.</Muted>
    {!rows.length ? <Empty text="No data" /> : rows.map((p: any) => (
      <Card key={p.pincode}>
        <Row style={{ justifyContent: 'space-between' }}><Body style={{ fontWeight: '700' }}>{`${p.pincode}${p.district ? ` · ${p.district}` : ''}`}</Body><Body style={{ fontWeight: '700' }}>{inr(p.incentive)}</Body></Row>
        <Muted>{`Shops ${p.shops} (sub ${p.sub_shops}) · offers ${p.offers} · partner joins ${p.partner_joins}`}</Muted>
        <Muted>{`Leads ${p.leads} · sold ${p.won} (${p.conversion_pct}%) · app orders ${p.app_orders}`}</Muted>
      </Card>
    ))}
  </>);
}

function Performance({ days }: { days: number }) {
  const router = useRouter();
  const q = useGet<any>('/admin/business/performance', { days });
  if (q.isLoading) return <Loading />;
  if (q.error) return <ErrorBox error={q.error} retry={q.refetch} />;
  const open = (id: number) => router.push({ pathname: '/console/business-retailer', params: { id: String(id) } });
  const d = q.data;
  return (<>
    <H2>Top partner shops</H2>
    {!d.partners.length ? <Empty text="No partner activity" /> : d.partners.map((r: any) => (
      <Card key={`p${r.id}`} onPress={() => open(r.id)}>
        <Row style={{ justifyContent: 'space-between' }}><Body style={{ fontWeight: '700', flex: 1 }}>{r.shop ?? `#${r.id}`}</Body><Body style={{ fontWeight: '700' }}>{inr(r.earned)}</Body></Row>
        <Muted>{`Leads ${r.leads} · sold ${r.won} (${r.conversion_pct}%) · app orders ${r.app_orders}`}</Muted>
      </Card>
    ))}
    <H2>Top shops promoting</H2>
    {!d.owners.length ? <Empty text="No promotions with leads" /> : d.owners.map((r: any) => (
      <Card key={`o${r.id}`} onPress={() => open(r.id)}>
        <Row style={{ justifyContent: 'space-between' }}><Body style={{ fontWeight: '700', flex: 1 }}>{r.shop ?? `#${r.id}`}</Body><Body style={{ fontWeight: '700' }}>{inr(r.incentive)}</Body></Row>
        <Muted>{`Offers ${r.offers} · leads ${r.leads} · sold ${r.won} (${r.conversion_pct}%) · still open ${r.open}`}</Muted>
      </Card>
    ))}
    <H2>Top coin networks</H2>
    {!d.coin_networks.length ? <Empty text="No coins given" /> : d.coin_networks.map((r: any) => (
      <Card key={`c${r.id}`} onPress={() => open(r.id)}>
        <Row style={{ justifyContent: 'space-between' }}><Body style={{ fontWeight: '700', flex: 1 }}>{r.shop ?? `#${r.id}`}</Body><Body>{`${r.issued} coins`}</Body></Row>
        <Muted>{`Sub Retailers earning ${r.subs} · coins used ${r.redeemed}`}</Muted>
      </Card>
    ))}
  </>);
}
