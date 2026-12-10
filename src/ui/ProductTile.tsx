import React from 'react';
import { Pressable, View } from 'react-native';
import { useRouter } from 'expo-router';
import { mediaUrl } from '../lib/api';
import { cartQty, clearCart, setCartQty, useStoreCart } from '../lib/storeCart';
import { colors, radius, shadow } from '../lib/theme';
import { tap } from './motion';
import { Alert } from './alert';
import { AppText as Text } from './AppText';
import { ProductImage } from './ProductImage';
import { inr } from './kit';

/** A product in a grid or a row: photo, price, discount, the store it comes from, and Add / quantity controls for the basket. */
export function ProductTile({ p, width }: { p: any; width?: number }) {
  const router = useRouter();
  const cart = useStoreCart();
  const qty = cartQty(cart.store_id === p.store_id ? cart : { store_id: null, store_name: '', lines: [] }, p.id);
  const store = { id: p.store_id, name: p.store_name ?? 'Store' };
  const line = { ...p, image_url: mediaUrl(p.image_url) };
  const add = (n: number) => {
    if (!setCartQty(store, line, n)) Alert.alert('Start a new basket?', `Your basket has items from ${cart.store_name}. Clear it and add from ${store.name}?`, [
      { text: 'Keep basket', style: 'cancel' }, { text: 'Start new', style: 'destructive', onPress: () => { clearCart(); setCartQty(store, line, n); } }]);
  };
  const off = p.discount_pct > 0 ? `${p.discount_pct}% OFF` : null;
  return (
    <View style={{ width: width ?? '48.5%', backgroundColor: colors.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, padding: 10, gap: 6, ...shadow }}>
      <Pressable onPress={() => router.push({ pathname: '/customer/store', params: { id: String(p.store_id) } })} style={{ gap: 6 }} accessibilityRole="button" accessibilityLabel={p.name}>
        <View>
          <ProductImage uri={mediaUrl(p.image_url)} style={{ opacity: p.in_stock ? 1 : 0.5 }} />
          {!!off && <View style={{ position: 'absolute', top: 6, left: 6, backgroundColor: colors.green, borderRadius: 6, paddingHorizontal: 6, paddingVertical: 2 }}><Text style={{ color: '#fff', fontSize: 10.5, fontWeight: '800' }}>{off}</Text></View>}
          {!p.in_stock && <View style={{ position: 'absolute', bottom: 6, left: 6, right: 6, backgroundColor: '#1A1D23CC', borderRadius: 6, paddingVertical: 3, alignItems: 'center' }}><Text style={{ color: '#fff', fontSize: 11.5, fontWeight: '700' }}>Out of stock</Text></View>}
        </View>
        {!!p.brand && <Text numberOfLines={1} style={{ color: colors.muted, fontSize: 11.5 }}>{p.brand}</Text>}
        <Text numberOfLines={2} style={{ color: colors.text, fontSize: 13.5, fontWeight: '600', minHeight: 36, lineHeight: 18 }}>{p.name}</Text>
        <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6, flexWrap: 'wrap' }}>
          <Text style={{ color: colors.text, fontSize: 16, fontWeight: '800' }}>{inr(p.price)}</Text>
          {!!p.mrp && Number(p.mrp) > Number(p.price) && <Text style={{ color: colors.muted, fontSize: 11.5, textDecorationLine: 'line-through' }}>{inr(p.mrp)}</Text>}
        </View>
        <Text numberOfLines={1} style={{ color: colors.muted, fontSize: 11 }}>per {p.unit}{p.store_name ? ` · ${p.store_name}` : ''}</Text>
      </Pressable>
      {!p.in_stock ? <View style={{ minHeight: 40 }} /> : qty > 0 ? <Stepper qty={qty} onChange={add} /> : (
        <Pressable onPress={() => { tap('light'); add(1); }} accessibilityRole="button" accessibilityLabel={`Add ${p.name}`}
          style={({ pressed }) => ({ minHeight: 40, borderRadius: radius.md, borderWidth: 1.5, borderColor: colors.cta, backgroundColor: pressed ? colors.cta + '1A' : colors.surface, alignItems: 'center', justifyContent: 'center' })}>
          <Text style={{ color: colors.cta, fontWeight: '800', fontSize: 14 }}>ADD</Text>
        </Pressable>
      )}
    </View>
  );
}

/** − qty + in one pill, the way shopping apps show a product already in the basket. */
export function Stepper({ qty, onChange }: { qty: number; onChange: (n: number) => void }) {
  const btn = (label: string, n: number, a11y: string) => (
    <Pressable onPress={() => { tap('light'); onChange(n); }} hitSlop={6} accessibilityRole="button" accessibilityLabel={a11y}
      style={({ pressed }) => ({ width: 40, minHeight: 40, alignItems: 'center', justifyContent: 'center', backgroundColor: pressed ? '#0000001A' : 'transparent' })}>
      <Text style={{ color: '#fff', fontSize: 20, fontWeight: '800' }}>{label}</Text>
    </Pressable>
  );
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderRadius: radius.md, backgroundColor: colors.cta, overflow: 'hidden' }}>
      {btn('−', qty - 1, 'Remove one')}
      <Text style={{ color: '#fff', fontWeight: '800', fontSize: 15 }} accessibilityLiveRegion="polite">{qty}</Text>
      {btn('+', qty + 1, 'Add one more')}
    </View>
  );
}

/** Products laid out two to a row. */
export function ProductGrid({ products }: { products: any[] }) {
  return <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 10 }}>{products.map((p) => <ProductTile key={`${p.store_id}-${p.id}`} p={p} />)}</View>;
}
