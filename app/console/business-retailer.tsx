import React, { useState } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { fieldErrors, useGet, useSend } from '../../src/lib/hooks';
import { Alert } from '../../src/ui/alert';
import { PromptModal, usePrompt } from '../../src/ui/PromptModal';
import { Body, Button, Card, Chip, ErrorBox, Field, H2, inr, Loading, Muted, Notice, Row, Screen } from '../../src/ui/kit';
import { day } from '../../src/ui/OrderBits';

const line = (label: string, value: string | number) => <Row style={{ justifyContent: 'space-between' }}><Muted>{label}</Muted><Body>{String(value)}</Body></Row>;

/** Admin: one retailer in the business network. Hierarchy, numbers as owner and partner, and the controls (block, hold rewards, change Main Retailer). */
export default function AdminBusinessRetailer() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const path = `/admin/business/retailers/${id}`;
  const q = useGet<any>(path);
  const inv = [path, '/admin/business/retailers', '/admin/business/overview'];
  const block = useSend<{ is_active: boolean; reason?: string }>(`/admin/users/${id}/status`, { invalidate: inv });
  const hold = useSend<{ reason: string }>(`${path}/hold`, { invalidate: inv, success: 'Rewards on hold' });
  const release = useSend<any>(`${path}/hold`, { method: 'DELETE', invalidate: inv, success: 'Hold lifted' });
  const [parent, setParent] = useState({ code: '', reason: '' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const move = useSend<{ parent_code: string | null; reason: string }>(`${path}/parent`, { invalidate: inv, success: 'Saved', onDone: () => setParent({ code: '', reason: '' }) });
  const prompt = usePrompt();
  if (q.isLoading) return <Loading />;
  if (q.error) return <ErrorBox error={q.error} retry={q.refetch} />;
  const r = q.data; const o = r.as_owner; const p = r.as_partner;
  const open = (rid: number) => router.push({ pathname: '/console/business-retailer', params: { id: String(rid) } });
  const saveParent = (code: string | null) => { setErrors({}); move.mutate({ parent_code: code, reason: parent.reason.trim() }, { onError: (e) => setErrors(fieldErrors(e)) }); };

  return (
    <Screen onRefresh={q.refetch} refreshing={q.isRefetching}>
      <PromptModal {...prompt.props} />
      <Card>
        <H2>{r.shop}</H2>
        <Muted>{`${r.owner} · ${r.phone} · ${r.code} · ${r.pincode ?? ''}`}</Muted>
        <Row>
          <Chip label={r.role === 'sub' ? 'Sub Retailer' : 'Main Retailer'} />
          <Chip label={r.plan?.active ? (r.plan.via === 'main_retailer' ? 'Plan via Main Retailer' : 'Plan active') : 'Plan not active'} tone={r.plan?.active ? 'ok' : 'warn'} />
          {!r.is_active && <Chip label="Blocked" tone="danger" />}
        </Row>
        {r.parent && <Button small variant="ghost" title={`Main Retailer: ${r.parent.shop}`} onPress={() => open(r.parent.id)} />}
        {!!r.held && <Notice tone="warn">{`Rewards on hold: ${r.held}`}</Notice>}
        <Row>
          {r.is_active
            ? <Button small variant="danger" title="Block" onPress={() => prompt.ask({ title: `Block ${r.shop}`, label: 'Reason', minLength: 3, danger: true, confirmLabel: 'Block', onSubmit: (v) => block.mutate({ is_active: false, reason: v.trim() }) })} />
            : <Button small title="Unblock" onPress={() => block.mutate({ is_active: true })} />}
          {r.held
            ? <Button small variant="ghost" title="Lift reward hold" onPress={() => release.mutate({})} />
            : <Button small variant="ghost" title="Hold rewards" onPress={() => prompt.ask({ title: 'Hold incentives and coins', label: 'Reason (the shop sees it)', minLength: 3, confirmLabel: 'Hold', onSubmit: (v) => hold.mutate({ reason: v.trim() }) })} />}
        </Row>
      </Card>

      <Card>
        <H2>As a partner</H2>
        {line('Offers joined', p.offers_joined)}
        {line('Leads brought', `${p.leads} · sold ${p.won} (${p.conversion_pct}%)`)}
        {line('App orders', `${p.app_orders} · cancelled ${p.cancelled_orders}`)}
        {line('Incentive earned', inr(p.earned))}
        {line('Available / on hold', `${inr(p.available)} / ${inr(p.held)}`)}
        {line('Withdrawn', inr(p.withdrawn))}
      </Card>
      <Card>
        <H2>As a promoting shop</H2>
        {line('Promotions', o.promotions)}
        {line('Leads received', `${o.leads} · sold ${o.won} (${o.conversion_pct}%)`)}
        {line('Incentive owed to partners', inr(o.owed))}
        {line('Still to pay', inr(o.outstanding))}
      </Card>
      <Card>
        <H2>Coins</H2>
        <Muted>{r.coin_rules.enabled ? `${r.coin_rules.coins_per_100} coins per ₹100 · 1 coin = ${inr(r.coin_rules.coin_value)} · hold ${r.coin_rules.hold_days} days${r.coin_rules.expiry_days ? ` · expire after ${r.coin_rules.expiry_days} days` : ''}` : 'Coins are off for this shop'}</Muted>
        {line('Listings', `${r.listings.total} · taken down ${r.listings.hidden}`)}
        {line('Disputes', `raised ${r.disputes.raised} · against ${r.disputes.against}`)}
      </Card>

      {r.subs_list.length > 0 && <H2>{`Sub Retailers (${r.subs_list.length})`}</H2>}
      {r.subs_list.map((s: any) => (
        <Card key={s.id} onPress={() => open(s.id)}>
          <Row style={{ justifyContent: 'space-between' }}><Body style={{ fontWeight: '700', flex: 1 }}>{s.shop}</Body>{!s.is_active && <Chip label="Blocked" tone="danger" />}{!!s.held && <Chip label="On hold" tone="warn" />}</Row>
          <Muted>{`${s.owner} · ${s.phone} · ${s.code}`}</Muted>
        </Card>
      ))}

      <Card>
        <H2>Main Retailer</H2>
        <Muted>Move this store under another Main Retailer, or make it independent. Only after the shop owners agree. The change is kept on record.</Muted>
        <Field label="Main Retailer store code" value={parent.code} onChangeText={(v) => setParent({ ...parent, code: v })} autoCapitalize="characters" error={errors.parent_code} />
        <Field label="Reason (kept on record)" value={parent.reason} onChangeText={(v) => setParent({ ...parent, reason: v })} error={errors.reason} />
        <Row>
          <Button small title="Move under this store" loading={move.isPending} disabled={parent.code.trim().length < 4 || parent.reason.trim().length < 5} onPress={() => saveParent(parent.code.trim())} />
          {r.parent && <Button small variant="danger" title="Make independent" disabled={parent.reason.trim().length < 5}
            onPress={() => Alert.alert('Make independent', 'The store will need its own AAYME plan to stay live.', [{ text: 'Back', style: 'cancel' }, { text: 'Confirm', onPress: () => saveParent(null) }])} />}
        </Row>
        {r.history.map((h: any) => <Muted key={h.id}>{`${day(h.at)}: ${h.action === 'linked' ? 'joined' : 'left'} ${h.parent_shop ?? `#${h.parent_id}`}${h.note ? ` · ${h.note}` : ''}`}</Muted>)}
      </Card>
    </Screen>
  );
}
