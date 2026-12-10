import React, { useState } from 'react';
import { Linking, View } from 'react-native';
import { Alert } from '../../src/ui/alert';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { api } from '../../src/lib/api';
import { useAuth } from '../../src/lib/auth';
import { useGet, useSend } from '../../src/lib/hooks';
import { STATUS_TONE } from '../../src/ui/OrdersScreen';
import { PaymentSchedule } from '../../src/ui/PaymentSchedule';
import { Body, Button, Card, Chip, ErrorBox, H2, inr, Loading, Muted, Row, Screen, Notice } from '../../src/ui/kit';
import { statusLabel, when, StatusIcon } from '../../src/ui/OrderBits';
import { colors } from '../../src/lib/theme';
import { Stepper } from '../../src/ui/ProductTile';

type Action = { to: string; label: string; danger?: boolean };

/** What each role may do next, mirroring the server's state machine (the server still enforces it). */
const NEXT: Record<string, Record<string, Action[]>> = {
  placed: { distributor: [{ to: 'accepted', label: 'Accept all' }, { to: 'rejected', label: 'Reject', danger: true }], retailer: [{ to: 'cancelled', label: 'Cancel order', danger: true }] },
  accepted: { distributor: [{ to: 'dispatched', label: 'Mark dispatched' }, { to: 'cancelled', label: 'Cancel', danger: true }], employee: [{ to: 'dispatched', label: 'Mark dispatched' }] },
  dispatched: { distributor: [{ to: 'out_for_delivery', label: 'Out for delivery' }], employee: [{ to: 'out_for_delivery', label: 'Out for delivery' }] },
  out_for_delivery: { distributor: [{ to: 'delivered', label: 'Mark delivered' }], employee: [{ to: 'delivered', label: 'Mark delivered' }] },
};

export default function OrderDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { role } = useAuth();
  const router = useRouter();
  const q = useGet<any>(`/orders/${id}`);
  const team = useGet<any>('/distributor/employees', undefined, role === 'distributor');
  const inv = [`/orders/${id}`, '/orders', '/distributor/deliveries'];
  const move = useSend<{ to: string; items?: { product_id: number; qty: number }[] }>(`/orders/${id}/transition`, { invalidate: inv });
  const assign = useSend<{ employee_id: number; deliver_on?: string }>(`/orders/${id}/assign`, { invalidate: inv });
  const [day, setDay] = useState(1);   // days from today the delivery should happen on (0 = today)
  const dateOf = (n: number) => new Date(Date.now() + 5.5 * 3600_000 + n * 86400_000).toISOString().slice(0, 10);
  const [adjusting, setAdjusting] = useState(false);
  const [qty, setQty] = useState<Record<number, number>>({});
  const o = q.data;

  if (q.isLoading) return <Loading />;
  if (q.error) return <ErrorBox error={q.error} retry={q.refetch} />;
  const actions = NEXT[o.status]?.[role as string] ?? [];
  const confirm = (a: Action) => Alert.alert(a.label, `Order #${o.id}`, [
    { text: 'Back', style: 'cancel' }, { text: 'Confirm', style: a.danger ? 'destructive' : 'default', onPress: () => move.mutate({ to: a.to }) },
  ]);
  // a short-lived signed link: the invoice page opens in the browser, which has no login
  const openInvoice = () => api<{ url: string }>(`/orders/${o.id}/invoice-link`).then((r) => Linking.openURL(r.url)).catch((e) => Alert.alert('Invoice', e.message));

  const startAdjust = () => { setQty(Object.fromEntries(o.items.map((i: any) => [i.product_id, i.qty]))); setAdjusting(true); };
  const acceptAdjusted = () => {
    const items = o.items.map((i: any) => ({ product_id: i.product_id, qty: Math.min(i.qty, Math.max(0, qty[i.product_id] ?? i.qty)) }));
    if (items.every((i: any) => i.qty === 0)) return Alert.alert('Nothing to ship', 'To refuse the whole order, reject it instead.');
    move.mutate({ to: 'accepted', items }, { onSuccess: () => setAdjusting(false) });
  };
  const canAssign = role === 'distributor' && ['accepted', 'dispatched', 'out_for_delivery'].includes(o.status);
  const cod = o.payment_method === 'cod';

  return (
    <Screen onRefresh={q.refetch} refreshing={q.isRefetching}>
      <Card>
        <Row style={{ flexWrap: 'nowrap', gap: 12 }}>
          <StatusIcon status={o.status} />
          <View style={{ flex: 1 }}><H2>{`Order #${o.id}`}</H2><Muted>{o.retailer_name}</Muted></View>
          <Chip label={statusLabel(o.status)} tone={STATUS_TONE[o.status]} />
        </Row>
        {o.salesperson_name ? <Muted>Sales person: {o.salesperson_name}</Muted> : null}
        <Muted>Distributor: {o.distributor_name}</Muted>
        <Row>
          <Chip label={cod ? 'Cash on delivery' : 'Khata (credit)'} tone={cod ? 'warn' : undefined} />
          {o.is_out_of_hierarchy && <Chip label="Outside network" />}
          {o.invoice_no ? <Chip label={`Invoice ${o.invoice_no}`} /> : null}
          <Chip label={o.bill_type === 'plain' ? 'Plain bill (no GST)' : 'GST bill'} />
        </Row>
        <Body style={{ fontWeight: '800', fontSize: 24 }}>{inr(o.total)}</Body>
        {o.is_adjusted && <Muted>Quantities were adjusted when accepting.</Muted>}
        {o.assigned_employee_name ? <Muted>{o.assigned_employee_kind === 'sales' ? 'Sales person' : 'Delivery person'}: {o.assigned_employee_name}{o.deliver_on ? ` · deliver on ${o.deliver_on}` : ''}</Muted> : null}
        {cod && o.status !== 'delivered' && role !== 'retailer' && <Notice tone="warn">{`Collect ${inr(o.total)} in cash on delivery.`}</Notice>}
      </Card>

      <PaymentSchedule orderId={o.id} role={role as string} status={o.status} />

      {!adjusting && !!actions.length && (
        <View style={{ gap: 8 }}>
          {/* the main next step is one big button; refusing or adjusting sits underneath */}
          {actions.filter((a) => !a.danger).map((a) => <Button key={a.to} title={a.label} loading={move.isPending} onPress={() => confirm(a)} />)}
          <Row>
            {o.status === 'placed' && role === 'distributor' && <Button small variant="ghost" title="Accept less…" onPress={startAdjust} />}
            {actions.filter((a) => a.danger).map((a) => <Button key={a.to} small variant="danger" title={a.label} loading={move.isPending} onPress={() => confirm(a)} />)}
          </Row>
        </View>
      )}

      {canAssign && (
        <Card>
          <H2>Delivery</H2>
          <Muted>Who delivers{o.assigned_employee_id ? '' : ' (none yet)'} and on which day</Muted>
          <Row>{[0, 1, 2, 3].map((n) => <Chip key={n} label={n === 0 ? 'Today' : n === 1 ? 'Tomorrow' : dateOf(n).slice(5)} active={day === n} onPress={() => setDay(n)} />)}</Row>
          <Row>{(team.data?.employees ?? []).filter((e: any) => e.is_active).map((e: any) => (
            <Chip key={e.id} label={`${e.name} (${e.kind === 'delivery' ? 'delivery' : 'sales'})${e.is_available ? '' : ' (leave)'} · ${e.open_orders} open`} active={o.assigned_employee_id === e.id} onPress={() => assign.mutate({ employee_id: e.id, deliver_on: dateOf(day) })} />
          ))}</Row>
        </Card>
      )}

      <Row>
        {role === 'retailer' && o.status === 'delivered' && <Button small variant="ghost" title="Return items" onPress={() => router.push({ pathname: '/return-new', params: { order_id: String(o.id) } })} />}
        {(role === 'retailer' || role === 'distributor') && <Button small variant="ghost" title="Get help" onPress={() => router.push({ pathname: '/support/new', params: { order_id: String(o.id) } })} />}
        {role === 'distributor' && o.invoice_no && <Button small variant="ghost" title="GST e-invoice" onPress={() => router.push({ pathname: '/einvoice', params: { order_id: String(o.id) } })} />}
        {o.invoice_no && <Button small variant="ghost" title="Invoice" onPress={openInvoice} />}
      </Row>

      <H2>{`Items (${o.items.length})`}</H2>
      <Card style={{ gap: 0, paddingVertical: 4 }}>
      {o.items.map((i: any, n: number) => (
        <View key={i.product_id} style={{ paddingVertical: 12, gap: 4, borderTopWidth: n ? 1 : 0, borderColor: colors.border }}>
          <Row style={{ justifyContent: 'space-between', flexWrap: 'nowrap', alignItems: 'flex-start' }}>
            <Body style={{ flex: 1, fontWeight: '600' }}>{i.name}</Body>
            {!adjusting && <Body style={{ fontWeight: '800' }}>{inr(i.line_total)}</Body>}
          </Row>
          <Muted>{i.qty}{i.ordered_qty !== i.qty ? ` of ${i.ordered_qty}` : ''} × {inr(i.unit_price)} · GST {i.gst_rate_bps / 100}%{i.price_list ? ` · ${i.price_list}` : ''}</Muted>
          {i.standard_unit_price != null && Number(i.standard_unit_price) !== Number(i.unit_price) && <Muted>Standard price {inr(i.standard_unit_price)}</Muted>}
          {adjusting && (
            <Row style={{ flexWrap: 'nowrap' }}>
              <View style={{ width: 130 }}><Stepper qty={qty[i.product_id] ?? i.qty} onChange={(v) => setQty({ ...qty, [i.product_id]: Math.max(0, Math.min(i.qty, v)) })} /></View>
              <Muted>{`ship of ${i.qty}`}</Muted>
            </Row>
          )}
        </View>
      ))}
      </Card>
      {adjusting && <Row><Button title="Accept with these quantities" onPress={acceptAdjusted} loading={move.isPending} /><Button variant="ghost" title="Cancel" onPress={() => setAdjusting(false)} /></Row>}

      <H2>History</H2>
      <Card style={{ gap: 0 }}>
        {o.events.map((e: any, n: number) => (
          <View key={n} style={{ flexDirection: 'row', gap: 12 }}>
            <View style={{ alignItems: 'center', width: 14 }}>
              <View style={{ width: 12, height: 12, borderRadius: 6, marginTop: 4, backgroundColor: n === o.events.length - 1 ? colors.primary : colors.border }} />
              {n < o.events.length - 1 && <View style={{ flex: 1, width: 2, backgroundColor: colors.border }} />}
            </View>
            <View style={{ flex: 1, paddingBottom: n < o.events.length - 1 ? 14 : 0 }}>
              <Body style={{ fontWeight: '600' }}>{statusLabel(e.to_status)}</Body>
              <Muted>{when(e.created_at)}</Muted>
            </View>
          </View>
        ))}
      </Card>
    </Screen>
  );
}
