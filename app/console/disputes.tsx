import React, { useState } from 'react';
import { useRouter } from 'expo-router';
import { useGet, useSend } from '../../src/lib/hooks';
import { Body, Button, Card, Chip, Empty, ErrorBox, Field, H2, Loading, Muted, Row, Screen, Tabs } from '../../src/ui/kit';
import { when } from '../../src/ui/OrderBits';

const KIND: Record<string, string> = { lead: 'Lead', incentive: 'Incentive', order: 'Order', coin: 'Coins', other: 'Other' };
type Action = 'none' | 'award_lead' | 'reverse_incentive' | 'reverse_coins' | 'hold' | 'release';
const ACTIONS: Record<string, [Action, string][]> = {
  lead: [['none', 'No change'], ['award_lead', 'Mark sold, pay partner'], ['reverse_incentive', 'Cancel incentive'], ['hold', 'Hold incentive'], ['release', 'Release hold']],
  incentive: [['none', 'No change'], ['reverse_incentive', 'Cancel incentive'], ['hold', 'Hold'], ['release', 'Release hold']],
  order: [['none', 'No change'], ['reverse_incentive', 'Cancel incentive'], ['reverse_coins', 'Take back coins'], ['hold', 'Hold rewards'], ['release', 'Release hold']],
  coin: [['none', 'No change'], ['reverse_coins', 'Take back coins'], ['hold', 'Hold'], ['release', 'Release hold']],
  other: [['none', 'No change']],
};

/** Admin: claims between shops about leads, sales and rewards. Read the full trail, then settle it (and fix the money in the same step). */
export default function AdminDisputes() {
  const [status, setStatus] = useState<'open' | 'resolved' | 'rejected'>('open');
  const [openId, setOpenId] = useState<number | null>(null);
  const q = useGet<any>('/admin/business/disputes', { status });
  return (
    <Screen onRefresh={q.refetch} refreshing={q.isRefetching}>
      <Tabs options={[['open', 'Open'], ['resolved', 'Resolved'], ['rejected', 'Rejected']]} value={status} onChange={(v) => { setStatus(v as any); setOpenId(null); }} />
      {q.isLoading ? <Loading /> : q.error ? <ErrorBox error={q.error} retry={q.refetch} /> : !q.data.disputes.length ? <Empty text="No disputes" /> : q.data.disputes.map((d: any) => (
        <Card key={d.id} onPress={() => setOpenId(openId === d.id ? null : d.id)}>
          <Row style={{ justifyContent: 'space-between' }}>
            <Body style={{ fontWeight: '700', flex: 1 }}>{`${KIND[d.kind]}${d.ref_id ? ` #${d.ref_id}` : ''} · ${d.raised_shop ?? ''}`}</Body>
            <Chip label={d.status} tone={d.status === 'open' ? 'warn' : d.status === 'resolved' ? 'ok' : undefined} />
          </Row>
          {!!d.against_shop && <Muted>{`Against ${d.against_shop}`}</Muted>}
          <Body>{d.message}</Body>
          <Muted>{when(d.created_at)}</Muted>
          {!!d.resolution && <Muted>{`Decision: ${d.resolution}${d.action && d.action !== 'none' ? ` (${d.action.replace(/_/g, ' ')})` : ''}`}</Muted>}
          {openId === d.id && <Detail id={d.id} kind={d.kind} open={d.status === 'open'} />}
        </Card>
      ))}
    </Screen>
  );
}

function Detail({ id, kind, open }: { id: number; kind: string; open: boolean }) {
  const router = useRouter();
  const q = useGet<any>(`/admin/business/disputes/${id}`);
  const [text, setText] = useState('');
  const [action, setAction] = useState<Action>('none');
  const resolve = useSend<{ status: string; resolution: string; action: Action }>(`/admin/business/disputes/${id}/resolve`, { invalidate: ['/admin/business/disputes', '/admin/business/overview'], success: 'Saved' });
  if (q.isLoading) return <Loading />;
  if (q.error) return <ErrorBox error={q.error} retry={q.refetch} />;
  const h = q.data.history;
  const shop = (rid?: number, label?: string) => (rid ? <Chip key={`${label}${rid}`} label={label ?? `#${rid}`} onPress={() => router.push({ pathname: '/console/business-retailer', params: { id: String(rid) } })} /> : null);
  return (<>
    {h?.entry && (<>
      <H2>Record</H2>
      {Object.entries(h.entry).filter(([, v]) => v != null && typeof v !== 'object').map(([k, v]) => <Muted key={k}>{`${k.replace(/_/g, ' ')}: ${String(v)}`}</Muted>)}
      {h.entry.partner && <Muted>{`partner: #${h.entry.partner.partner_id} via ${h.entry.partner.via} · ${h.entry.partner.status}`}</Muted>}
      {h.entry.incentive && <Muted>{`incentive #${h.entry.incentive.id}: ₹${h.entry.incentive.amount} · ${h.entry.incentive.status}`}</Muted>}
      {h.entry.coins && <Muted>{`coins #${h.entry.coins.id}: ${h.entry.coins.coins} · ${h.entry.coins.status}`}</Muted>}
      <Row>
        {shop(h.entry.partner_id ?? h.entry.holder_id ?? h.entry.partner?.partner_id, 'Partner / Sub Retailer')}
        {shop(h.entry.owner_id ?? h.entry.parent_id ?? h.entry.seller_id, 'Owner / seller')}
      </Row>
    </>)}
    {h?.events?.length > 0 && <H2>History</H2>}
    {h?.events?.map((e: any, i: number) => <Muted key={`e${i}`}>{`${when(e.at)} · ${e.kind}${e.amount != null ? ` ₹${e.amount}` : ''}${e.coins != null ? ` ${e.coins} coins` : ''}${e.note ? ` · ${e.note}` : ''}${e.actor ? ` · ${e.actor}` : ''}`}</Muted>)}
    {h?.audit?.length > 0 && <H2>Audit log</H2>}
    {h?.audit?.map((a: any, i: number) => <Muted key={`a${i}`}>{`${when(a.created_at)} · ${a.action}${a.actor ? ` · ${a.actor}` : ''}`}</Muted>)}
    {open && (<>
      <H2>Decision</H2>
      <Row>{(ACTIONS[kind] ?? ACTIONS.other).map(([k, label]) => <Chip key={k} label={label} active={action === k} onPress={() => setAction(k)} />)}</Row>
      <Field label="Decision (both shops see it)" value={text} onChangeText={setText} multiline />
      <Row>
        <Button small title="Resolve" loading={resolve.isPending} disabled={text.trim().length < 3} onPress={() => resolve.mutate({ status: 'resolved', resolution: text.trim(), action })} />
        <Button small variant="danger" title="Reject claim" disabled={text.trim().length < 3} onPress={() => resolve.mutate({ status: 'rejected', resolution: text.trim(), action: 'none' })} />
      </Row>
    </>)}
  </>);
}
