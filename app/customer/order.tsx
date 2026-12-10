import React from 'react';
import { Linking, View } from 'react-native';
import { colors } from '../../src/lib/theme';
import { useLocalSearchParams } from 'expo-router';
import { useGet, useSend } from '../../src/lib/hooks';
import { Alert } from '../../src/ui/alert';
import { Body, Button, Card, Chip, ErrorBox, H2, inr, Loading, Muted, Notice, Row, Screen } from '../../src/ui/kit';
import { OrderTracker, StatusIcon, statusLabel, when } from '../../src/ui/OrderBits';

const TONE: Record<string, 'ok' | 'warn' | 'danger' | undefined> = { placed: 'warn', delivered: 'ok', cancelled: 'danger', rejected: 'danger' };

/** One order from a store: what was bought, where it is, and cancel while the store has not accepted it. */
export default function CustomerOrder() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const q = useGet<any>(`/customer/orders/${id}`);
  const cancel = useSend<any>(`/customer/orders/${id}/cancel`, { invalidate: [`/customer/orders/${id}`, '/customer/orders'], success: 'Order cancelled' });
  const o = q.data;
  if (q.isLoading) return <Screen><Loading /></Screen>;
  if (q.error) return <Screen><ErrorBox error={q.error} retry={q.refetch} /></Screen>;
  return (
    <Screen onRefresh={q.refetch} refreshing={q.isRefetching}>
      <Card>
        <Row style={{ flexWrap: 'nowrap', gap: 12 }}>
          <StatusIcon status={o.status} />
          <View style={{ flex: 1 }}><H2>{o.store_name}</H2><Muted>{`Order #${o.id} · ${when(o.created_at)}`}</Muted></View>
          <Chip label={statusLabel(o.status)} tone={TONE[o.status]} />
        </Row>
        <View style={{ height: 8 }} />
        <OrderTracker status={o.status} />
      </Card>
      {(o.status === 'cancelled' || o.status === 'rejected') && <Notice>{o.status === 'cancelled' ? 'This order was cancelled.' : 'The store could not take this order.'}</Notice>}
      {!!o.delivery_address && <Card><Muted>Deliver to</Muted><Body>{o.delivery_address}</Body></Card>}

      <H2>{`Items (${o.items.length})`}</H2>
      <Card style={{ gap: 0, paddingVertical: 4 }}>
        {o.items.map((i: any, n: number) => (
          <Row key={i.id} style={{ justifyContent: 'space-between', flexWrap: 'nowrap', paddingVertical: 12, borderTopWidth: n ? 1 : 0, borderColor: colors.border }}>
            <Body style={{ flex: 1 }}>{`${i.name} × ${i.qty}`}</Body><Body style={{ fontWeight: '700' }}>{inr(i.line_total)}</Body>
          </Row>
        ))}
      </Card>
      <H2>Bill details</H2>
      <Card>
        <Row style={{ justifyContent: 'space-between' }}><Muted>Items total</Muted><Body>{inr(o.subtotal)}</Body></Row>
        <Row style={{ justifyContent: 'space-between' }}><Muted>Delivery fee</Muted><Body style={!Number(o.delivery_fee) ? { color: colors.green, fontWeight: '700' } : undefined}>{Number(o.delivery_fee) ? inr(o.delivery_fee) : 'Free'}</Body></Row>
        <View style={{ height: 1, backgroundColor: colors.border, marginVertical: 4 }} />
        <Row style={{ justifyContent: 'space-between' }}><Body style={{ fontWeight: '800' }}>Total</Body><Body style={{ fontWeight: '800', fontSize: 18 }}>{inr(o.total)}</Body></Row>
        <Muted style={{ color: o.payment_status === 'paid' ? colors.green : colors.warn, fontWeight: '600' }}>{`${o.payment_method === 'cod' ? 'Cash on delivery' : 'UPI'} · ${o.payment_status === 'paid' ? 'Paid' : 'Payment pending'}`}</Muted>
      </Card>
      {!!o.store_phone && <Button variant="ghost" title="Call the store" onPress={() => Linking.openURL(`tel:${o.store_phone}`)} />}
      {o.status === 'placed' && <Button variant="danger" title="Cancel order" loading={cancel.isPending} onPress={() => Alert.alert('Cancel this order?', `Order #${o.id}`, [{ text: 'Back', style: 'cancel' }, { text: 'Cancel order', style: 'destructive', onPress: () => cancel.mutate({}) }])} />}
    </Screen>
  );
}
