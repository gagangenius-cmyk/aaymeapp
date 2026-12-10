import { Ionicons } from '@expo/vector-icons';
import { View } from 'react-native';
import React, { useState } from 'react';
import { useRouter } from 'expo-router';
import { mediaUrl } from '../../src/lib/api';
import { ProductImage } from '../../src/ui/ProductImage';
import { useGet, useSend } from '../../src/lib/hooks';
import { Alert } from '../../src/ui/alert';
import { PromptModal, usePrompt } from '../../src/ui/PromptModal';
import { Body, Button, Card, Chip, Empty, ErrorBox, H1, inr, Loading, Muted, Row, Screen, Tabs } from '../../src/ui/kit';
import { SearchBar } from '../../src/ui/SearchBar';
import { colors } from '../../src/lib/theme';

const FILTERS = [['', 'All'], ['active', 'Active'], ['low', 'Low stock'], ['out', 'Out of stock'], ['hidden', 'Hidden']] as const;

/** The distributor's catalog with stock and approval status. "Select" turns on bulk actions for many products at once. */
export default function Catalog() {
  const router = useRouter();
  const [text, setText] = useState('');
  const [status, setStatus] = useState('');
  const [selecting, setSelecting] = useState(false);
  const [picked, setPicked] = useState<number[]>([]);
  const prompt = usePrompt();
  const q = useGet<any>('/catalog', { q: text.trim() || undefined, status: status || undefined, limit: 50 });
  const bulk = useSend<{ ids: number[]; action: string; value?: string | number }>('/catalog/bulk/apply', {
    invalidate: ['/catalog'], onDone: () => { setPicked([]); setSelecting(false); }, success: 'Products updated',
  });
  const toggle = (id: number) => setPicked(picked.includes(id) ? picked.filter((x) => x !== id) : [...picked, id]);
  const run = (action: string, value?: string | number) => bulk.mutate({ ids: picked, action, ...(value !== undefined ? { value } : {}) });
  const ask = (title: string, label: string, action: string, asNumber: boolean) =>
    prompt.ask({ title, label, minLength: 1, confirmLabel: 'Apply', onSubmit: (v) => run(action, asNumber ? Number(v) : v) });

  return (
    <Screen onRefresh={q.refetch} refreshing={q.isRefetching}>
      <H1>Products</H1>
      <Row>
        <Button title="Add product" onPress={() => router.push('/product-form')} />
        <Button variant="ghost" title="Bulk upload" onPress={() => router.push('/import')} />
        <Button variant="ghost" title={selecting ? 'Done' : 'Select'} onPress={() => { setSelecting(!selecting); setPicked([]); }} />
      </Row>
      {selecting && (
        <Card>
          <Muted>{picked.length} selected</Muted>
          <Row>
            <Button small variant="ghost" title="Show" disabled={!picked.length} onPress={() => run('activate')} />
            <Button small variant="ghost" title="Hide" disabled={!picked.length} onPress={() => run('deactivate')} />
            <Button small variant="ghost" title="Price ±%" disabled={!picked.length} onPress={() => ask('Change price', 'Percent (e.g. 5 raises, -5 lowers)', 'price_percent', true)} />
            <Button small variant="ghost" title="Add stock" disabled={!picked.length} onPress={() => ask('Add or remove stock', 'Units (negative removes)', 'stock_add', true)} />
            <Button small variant="danger" title="Delete" disabled={!picked.length} onPress={() => Alert.alert('Delete products?', `${picked.length} products will be removed.`, [{ text: 'Cancel', style: 'cancel' }, { text: 'Delete', style: 'destructive', onPress: () => run('delete') }])} />
          </Row>
        </Card>
      )}
      <SearchBar value={text} onChange={setText} placeholder="Name, brand, SKU or barcode" scan />
      <Tabs options={FILTERS} value={status} onChange={setStatus} />
      {q.data?.summary && <Muted>{q.data.summary.total} products · {q.data.summary.low_stock} low · {q.data.summary.out_of_stock} out of stock</Muted>}
      {q.isLoading ? <Loading /> : q.error ? <ErrorBox error={q.error} retry={q.refetch} /> : !q.data.products.length ? <Empty text="No products" /> :
        q.data.products.map((p: any) => (
          <Card key={p.id} style={picked.includes(p.id) ? { borderColor: colors.primary, borderWidth: 1.5 } : undefined}
            onPress={() => (selecting ? toggle(p.id) : router.push({ pathname: '/product-form', params: { id: String(p.id) } }))}>
            <Row style={{ flexWrap: 'nowrap', alignItems: 'flex-start', gap: 12 }}>
              {selecting && <Ionicons name={picked.includes(p.id) ? 'checkbox' : 'square-outline'} size={26} color={picked.includes(p.id) ? colors.primary : colors.muted} />}
              <ProductImage uri={mediaUrl(p.image_url)} size={64} style={{ opacity: p.is_active ? 1 : 0.5 }} />
              <View style={{ flex: 1, gap: 2 }}>
                <Row style={{ justifyContent: 'space-between', flexWrap: 'nowrap', alignItems: 'flex-start' }}>
                  <Body style={{ fontWeight: '700', flex: 1 }}>{p.display_name}</Body>
                  <Body style={{ fontWeight: '800' }}>{inr(p.price)}</Body>
                </Row>
                <Muted>{`per ${p.unit} · GST ${p.gst_rate_bps / 100}% · MOQ ${p.min_order_qty}`}</Muted>
                <Row style={{ gap: 6 }}>
                  <Chip label={p.stock_qty <= 0 ? 'Out of stock' : `Stock ${p.stock_qty}${p.reserved_qty ? ` (${p.reserved_qty} reserved)` : ''}`} tone={p.stock_qty <= 0 ? 'danger' : undefined} />
                  {!p.is_active && <Chip label="Hidden" />}
                  {p.review_status !== 'approved' && <Chip label={p.review_status === 'pending' ? 'Waiting for approval' : 'Rejected'} tone={p.review_status === 'pending' ? 'warn' : 'danger'} />}
                </Row>
                {p.review_note ? <Muted>Reviewer: {p.review_note}</Muted> : null}
              </View>
            </Row>
          </Card>
        ))}
      <PromptModal {...prompt.props} />
    </Screen>
  );
}
