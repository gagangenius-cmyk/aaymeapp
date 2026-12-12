import React, { useState } from 'react';
import { Linking, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useGet, useSend } from '../../src/lib/hooks';
import { Alert } from '../../src/ui/alert';
import { PromptModal, usePrompt } from '../../src/ui/PromptModal';
import { Body, Button, Card, Chip, Empty, ErrorBox, H2, inr, Loading, Muted, Row, Screen, Tabs } from '../../src/ui/kit';
import { StatusIcon, statusLabel, when } from '../../src/ui/OrderBits';
import { colors } from '../../src/lib/theme';

const FILTERS: [string, string][] = [['open', 'Open'], ['placed', 'New'], ['accepted', 'Accepted'], ['out_for_delivery', 'On the way'], ['delivered', 'Delivered'], ['cancelled', 'Cancelled'], ['', 'All']];
const TONE: Record<string, 'ok' | 'warn' | 'danger' | undefined> = { placed: 'warn', delivered: 'ok', cancelled: 'danger', rejected: 'danger' };

/** Online orders from customers: accept, send out, deliver, and mark paid. */
export default function StoreOrders() {
  const params = useLocalSearchParams<{ delivery?: string }>();
  const [status, setStatus] = useState(params.delivery ? 'out_for_delivery' : 'open');
  const [open, setOpen] = useState<number | null>(null);
  const q = useGet<any>('/store/orders', { status: status || undefined, channel: 'online' });
  const detail = useGet<any>(`/store/orders/${open}`, undefined, open !== null);
  const inv = ['/store/orders', '/store/dashboard', `/store/orders/${open}`, '/store/daybook'];
  const move = useSend<{ id: number; to: string }>((b) => `/store/orders/${b.id}/transition`, { invalidate: inv, success: 'Order updated' });
  const paid = useSend<{ id: number }>((b) => `/store/orders/${b.id}/mark-paid`, { invalidate: inv, success: 'Marked as paid' });
  const refund = useSend<{ id: number; amount: string; reason: string }>((b) => `/store/orders/${b.id}/refund`, { invalidate: [...inv, '/store/network/summary'], success: 'Refund recorded' });
  const prompt = usePrompt();
  const askRefund = (id: number) => prompt.ask({
    title: `Refund on order #${id}`, label: 'Amount given back (₹)', confirmLabel: 'Next',
    onSubmit: (amount) => setTimeout(() => prompt.ask({ title: 'Reason for the refund', label: 'Reason', minLength: 3, confirmLabel: 'Record refund', onSubmit: (reason) => refund.mutate({ id, amount: amount.trim(), reason: reason.trim() }) }), 300),
  });
  const ask = (id: number, to: string, label: string) => Alert.alert(label, `Order #${id}`, [{ text: 'Back', style: 'cancel' }, { text: label, onPress: () => move.mutate({ id, to }) }]);
  return (
    <Screen onRefresh={q.refetch} refreshing={q.isRefetching}>
      <PromptModal {...prompt.props} />
      <Tabs options={FILTERS} value={status} onChange={setStatus} />
      {q.isLoading ? <Loading /> : q.error ? <ErrorBox error={q.error} retry={q.refetch} /> : !q.data.orders.length ? <Empty text="No orders here" /> :
        q.data.orders.map((o: any) => (
          <Card key={o.id} onPress={() => setOpen(open === o.id ? null : o.id)}>
            <Row style={{ flexWrap: 'nowrap', alignItems: 'flex-start', gap: 12 }}>
              <StatusIcon status={o.status} />
              <View style={{ flex: 1, gap: 2 }}>
                <Row style={{ justifyContent: 'space-between', flexWrap: 'nowrap' }}><Body style={{ fontWeight: '700', flex: 1 }} >{o.customer_name}</Body><Body style={{ fontWeight: '800' }}>{inr(o.total)}</Body></Row>
                <Muted>{`#${o.id} · ${o.item_count} ${o.item_count === 1 ? 'item' : 'items'} · ${when(o.created_at)}`}</Muted>
                <Row style={{ justifyContent: 'space-between', flexWrap: 'nowrap' }}>
                  <Muted style={{ color: o.payment_status === 'paid' ? colors.green : colors.warn, fontWeight: '600' }}>{`${o.payment_method === 'cod' ? 'Cash' : 'UPI'} · ${o.payment_status === 'paid' ? 'Paid' : 'Payment pending'}`}</Muted>
                  <Chip label={statusLabel(o.status)} tone={TONE[o.status]} />
                </Row>
              </View>
            </Row>
            {open === o.id && detail.data && (<>
              <View style={{ height: 1, backgroundColor: colors.border, marginVertical: 4 }} />
              <H2>Items</H2>
              {detail.data.items.map((i: any) => <Row key={i.id} style={{ justifyContent: 'space-between' }}><Body style={{ flex: 1 }}>{i.name} × {i.qty}</Body><Body>{inr(i.line_total)}</Body></Row>)}
              {!!detail.data.delivery_address && <Muted>Deliver to: {detail.data.delivery_address}</Muted>}
              {!!detail.data.note && <Muted>Note: {detail.data.note}</Muted>}
              {!!detail.data.network && (
                <Muted style={{ color: colors.warn }}>
                  AAYME network order: this customer belongs to {detail.data.network.customer_of ?? 'another store'}. Commission {detail.data.network.commission_pct.join(' / ')}%
                  {detail.data.network.commission ? ` · charged ${inr(detail.data.network.commission)}` : ' · charged when delivered and paid'}
                </Muted>
              )}
              {!!detail.data.partner && (
                <Muted style={{ color: colors.warn }}>
                  {`Brought by partner ${detail.data.partner.shop ?? ''} (${detail.data.partner.via === 'lead' ? 'their lead' : 'their offer code'}). Incentive ${inr(detail.data.partner.incentive)}${detail.data.partner.status === 'earned' ? ' · due' : detail.data.partner.status === 'cancelled' ? ' · none (cancelled)' : ' · due when delivered and paid'}`}
                </Muted>
              )}
              {Number(detail.data.refunded) > 0 && <Muted>Refunded: {inr(detail.data.refunded)}</Muted>}
              {/* the next step is one big button; everything else is a smaller choice underneath */}
              {o.status === 'placed' && <Row style={{ flexWrap: 'nowrap' }}><View style={{ flex: 2 }}><Button title="Accept order" onPress={() => ask(o.id, 'accepted', 'Accept')} /></View><View style={{ flex: 1 }}><Button variant="danger" title="Reject" onPress={() => ask(o.id, 'rejected', 'Reject')} /></View></Row>}
              {o.status === 'accepted' && <Button title="Send out for delivery" onPress={() => ask(o.id, 'out_for_delivery', 'Out for delivery')} />}
              {o.status === 'out_for_delivery' && <Button title="Mark delivered" onPress={() => ask(o.id, 'delivered', 'Delivered')} />}
              <Row>
                {!!o.customer_phone && <Button small variant="ghost" title="Call customer" onPress={() => Linking.openURL(`tel:${o.customer_phone}`)} />}
                {o.status === 'accepted' && <Button small variant="ghost" title="Delivered" onPress={() => ask(o.id, 'delivered', 'Delivered')} />}
                {o.payment_status !== 'paid' && !['cancelled', 'rejected'].includes(o.status) && <Button small variant="ghost" title="Mark paid" onPress={() => paid.mutate({ id: o.id })} />}
                {o.status === 'delivered' && <Button small variant="ghost" title="Refund" onPress={() => askRefund(o.id)} />}
                {['placed', 'accepted', 'out_for_delivery'].includes(o.status) && <Button small variant="danger" title="Cancel" onPress={() => ask(o.id, 'cancelled', 'Cancel order')} />}
              </Row>
            </>)}
          </Card>
        ))}
    </Screen>
  );
}
