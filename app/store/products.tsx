import React, { useState } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { mediaUrl } from '../../src/lib/api';
import { useGet } from '../../src/lib/hooks';
import { ProductImage } from '../../src/ui/ProductImage';
import { SearchBar } from '../../src/ui/SearchBar';
import { colors } from '../../src/lib/theme';
import { Body, Button, Card, Chip, Empty, ErrorBox, inr, Loading, Muted, Row, Screen, Tabs } from '../../src/ui/kit';

const FILTERS: [string, string][] = [['all', 'All'], ['active', 'On sale'], ['low', 'Low stock'], ['out', 'Out of stock'], ['hidden', 'Hidden']];

/** The store's products: search (or scan a barcode), filter, add your own, or copy from your distributor's catalogue. */
export default function StoreProducts() {
  const router = useRouter();
  const [text, setText] = useState('');
  const [status, setStatus] = useState('all');
  const q = useGet<any>('/store/products', { q: text.trim() || undefined, status });
  return (
    <Screen onRefresh={q.refetch} refreshing={q.isRefetching}>
      <Row style={{ flexWrap: 'nowrap' }}>
        <View style={{ flex: 1 }}><Button title="+ Add product or service" onPress={() => router.push('/store/product-form')} /></View>
        <View style={{ flex: 1 }}><Button variant="ghost" title="From my distributor" onPress={() => router.push('/store/import')} /></View>
      </Row>
      <SearchBar value={text} onChange={setText} placeholder="Name, brand, SKU or barcode" scan />
      <Tabs options={FILTERS} value={status} onChange={setStatus} />
      {q.isLoading ? <Loading /> : q.error ? <ErrorBox error={q.error} retry={q.refetch} /> : !q.data.products.length ? <Empty text="No products yet. Add your own, or copy some from your distributor." /> :
        q.data.products.map((p: any) => (
          <Card key={p.id} onPress={() => router.push({ pathname: '/store/product-form', params: { id: String(p.id) } })}>
            <Row style={{ flexWrap: 'nowrap', alignItems: 'flex-start', gap: 12 }}>
              <ProductImage uri={mediaUrl(p.image_url)} size={64} />
              <View style={{ flex: 1, gap: 2 }}>
                <Row style={{ justifyContent: 'space-between', flexWrap: 'nowrap' }}><Body style={{ fontWeight: '700', flex: 1 }}>{p.name}</Body><Body style={{ fontWeight: '800' }}>{inr(p.price)}</Body></Row>
                <Muted>{p.category ?? 'No category'}{p.barcode ? ` · ${p.barcode}` : ''}{p.imported ? ' · from distributor' : ''}</Muted>
                {p.kind === 'service'
                  ? <Muted>{`Service${p.is_active ? '' : ' · hidden'}${p.cost ? ` · cost ${inr(p.cost)}` : ''}`}</Muted>
                  : <Muted style={{ color: p.stock_qty <= 0 ? colors.danger : undefined, fontWeight: p.stock_qty <= 0 ? '600' : undefined }}>Stock {p.stock_qty}{p.is_active ? '' : ' · hidden'}{p.cost ? ` · cost ${inr(p.cost)}` : ''}</Muted>}
              </View>
            </Row>
          </Card>
        ))}
    </Screen>
  );
}
