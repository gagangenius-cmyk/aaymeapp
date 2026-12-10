import React, { useState } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { useGet } from '../lib/hooks';
import { Body, Card, Empty, ErrorBox, H1, inr, Loading, Muted, Row, Screen } from './kit';
import { StatusChip, StatusFilter, StatusIcon, when } from './OrderBits';

export const STATUS_TONE: Record<string, 'ok' | 'warn' | 'danger' | undefined> = { placed: 'warn', delivered: 'ok', rejected: 'danger', cancelled: 'danger' };
const FILTERS = ['', 'placed', 'accepted', 'dispatched', 'out_for_delivery', 'delivered', 'cancelled'];

/** Orders for whoever is signed in: the API scopes the list (retailer's own, distributor's, or the employee's assigned deliveries). */
export function OrdersScreen({ title = 'Orders' }: { title?: string }) {
  const router = useRouter();
  const [status, setStatus] = useState('');
  const q = useGet<any>('/orders', { status: status || undefined, limit: 50 });
  return (
    <Screen onRefresh={q.refetch} refreshing={q.isRefetching}>
      <H1>{title}</H1>
      <StatusFilter options={FILTERS} value={status} onChange={setStatus} />
      {q.isLoading ? <Loading /> : q.error ? <ErrorBox error={q.error} retry={q.refetch} /> : !q.data.orders.length ? <Empty text="No orders yet" /> :
        q.data.orders.map((o: any) => (
          <Card key={o.id} onPress={() => router.push({ pathname: '/order/[id]', params: { id: String(o.id) } })}>
            <Row style={{ flexWrap: 'nowrap', alignItems: 'flex-start', gap: 12 }}>
              <StatusIcon status={o.status} />
              <View style={{ flex: 1, gap: 2 }}>
                <Row style={{ justifyContent: 'space-between', flexWrap: 'nowrap' }}><Body style={{ fontWeight: '700', flex: 1 }} >{`Order #${o.id}`}</Body><Body style={{ fontWeight: '800' }}>{inr(o.total)}</Body></Row>
                <Muted numberOfLines={1}>{o.retailer_name} → {o.distributor_name}</Muted>
                <Row style={{ justifyContent: 'space-between', flexWrap: 'nowrap' }}>
                  <Muted>{`${when(o.created_at)} · ${o.item_count} ${o.item_count === 1 ? 'item' : 'items'}${o.is_out_of_hierarchy ? ' · outside network' : ''}`}</Muted>
                  <StatusChip status={o.status} />
                </Row>
              </View>
            </Row>
          </Card>
        ))}
    </Screen>
  );
}
