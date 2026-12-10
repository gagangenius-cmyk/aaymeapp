import React from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { useGet } from '../../src/lib/hooks';
import { Body, Button, Card, Empty, ErrorBox, H1, inr, Loading, Muted, Row, Screen } from '../../src/ui/kit';
import { StatusChip, StatusIcon, when } from '../../src/ui/OrderBits';

export const ORDER_TONE: Record<string, 'ok' | 'warn' | 'danger' | undefined> = { placed: 'warn', delivered: 'ok', rejected: 'danger', cancelled: 'danger' };

/** A customer's orders from stores. */
export default function CustomerOrders() {
  const router = useRouter();
  const q = useGet<any>('/customer/orders');
  return (
    <Screen onRefresh={q.refetch} refreshing={q.isRefetching}>
      <H1>My orders</H1>
      {q.isLoading ? <Loading /> : q.error ? <ErrorBox error={q.error} retry={q.refetch} /> : !q.data.orders.length ? <><Empty text="No orders yet" /><Button title="Start shopping" onPress={() => router.replace('/(customer)')} /></> :
        q.data.orders.map((o: any) => (
          <Card key={o.id} onPress={() => router.push({ pathname: '/customer/order', params: { id: String(o.id) } })}>
            <Row style={{ flexWrap: 'nowrap', alignItems: 'flex-start', gap: 12 }}>
              <StatusIcon status={o.status} />
              <View style={{ flex: 1, gap: 2 }}>
                <Row style={{ justifyContent: 'space-between', flexWrap: 'nowrap' }}><Body style={{ fontWeight: '700', flex: 1 }} >{o.store_name}</Body><Body style={{ fontWeight: '800' }}>{inr(o.total)}</Body></Row>
                <Muted>{`Order #${o.id} · ${o.item_count} ${o.item_count === 1 ? 'item' : 'items'}`}</Muted>
                <Row style={{ justifyContent: 'space-between', flexWrap: 'nowrap' }}><Muted>{when(o.created_at)}</Muted><StatusChip status={o.status} /></Row>
              </View>
            </Row>
          </Card>
        ))}
    </Screen>
  );
}
