import React, { useState } from 'react';
import { BANNER_RATIO } from '../../src/lib/banner';
import { Image, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLocalSearchParams } from 'expo-router';
import { mediaUrl } from '../../src/lib/api';
import { useGet } from '../../src/lib/hooks';
import { ProductImage } from '../../src/ui/ProductImage';
import { cartCount, cartQty, clearCart, setCartQty, useStoreCart } from '../../src/lib/storeCart';
import { colors, radius } from '../../src/lib/theme';
import { BasketBar } from '../../src/ui/BasketBar';
import { Stepper } from '../../src/ui/ProductTile';
import { SearchBar } from '../../src/ui/SearchBar';
import { AppText as Text } from '../../src/ui/AppText';
import { tap } from '../../src/ui/motion';
import { Alert } from '../../src/ui/alert';
import { AdBanners } from '../../src/ui/AdBanners';
import { NoticeTicker } from '../../src/ui/NoticeTicker';
import { StoreHeader } from '../../src/ui/StoreHeader';
import { Body, Card, Chip, Empty, ErrorBox, inr, Loading, Muted, Row, Screen, Section } from '../../src/ui/kit';


/** A store's full profile and menu: details, offers, categories and products, with a basket. */
export default function CustomerStore() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const cart = useStoreCart();
  const [category, setCategory] = useState('');
  const [text, setText] = useState('');
  const view = useGet<any>(`/customer/stores/${id}`);
  const products = useGet<any>(`/customer/stores/${id}/products`, { category: category || undefined, q: text.trim() || undefined });
  const s = view.data?.store;
  const add = (p: any, qty: number) => {
    if (!setCartQty({ id: s.id, name: s.name }, p, qty)) Alert.alert('Start a new basket?', `Your basket has items from ${cart.store_name}. Clear it and add from ${s.name}?`, [
      { text: 'Keep basket', style: 'cancel' }, { text: 'Start new', style: 'destructive', onPress: () => { clearCart(); setCartQty({ id: s.id, name: s.name }, p, qty); } }]);
  };
  if (view.isLoading) return <Screen><Loading /></Screen>;
  if (view.error) return <Screen><ErrorBox error={view.error} retry={view.refetch} /></Screen>;
  const count = cart.store_id === s.id ? cartCount(cart) : 0;
  return (
    <View style={{ flex: 1 }}>
      <Screen onRefresh={() => { view.refetch(); products.refetch(); }} refreshing={view.isRefetching}>
        <StoreHeader s={s} />

        {!!s.notice && <NoticeTicker text={s.notice} />}
        <AdBanners position="store" />

        {view.data.offers.map((o: any) => <Card key={o.id}>{!!o.image_url && <Image source={{ uri: mediaUrl(o.image_url)! }} resizeMode="cover" style={{ width: '100%', aspectRatio: BANNER_RATIO, borderRadius: 16 }} />}<Body style={{ fontWeight: '800', color: colors.primary }}>{o.title}</Body>{!!o.description && <Muted>{o.description}</Muted>}</Card>)}

        <Section title="Products" />
        <SearchBar value={text} onChange={setText} placeholder="Search in this store" />
        {!!view.data.categories.length && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }} style={{ flexGrow: 0 }}>
            <Chip label="All" active={category === ''} onPress={() => setCategory('')} />
            {view.data.categories.map((c: any) => <Chip key={c.name} label={c.name} active={category === c.name} onPress={() => setCategory(c.name)} />)}
          </ScrollView>
        )}
        {products.isLoading ? <Loading /> : products.error ? <ErrorBox error={products.error} retry={products.refetch} /> : !products.data.products.length ? <Empty text="No products found" /> :
          <Card style={{ gap: 0, paddingVertical: 4 }}>
          {products.data.products.map((p: any, i: number) => {
            const qty = cartQty(cart.store_id === s.id ? cart : { store_id: null, store_name: '', lines: [] }, p.id);
            return (
              <View key={p.id} style={{ flexDirection: 'row', gap: 12, paddingVertical: 12, borderTopWidth: i ? 1 : 0, borderColor: colors.border }}>
                <View>
                  <ProductImage uri={mediaUrl(p.image_url)} size={88} style={{ opacity: p.in_stock ? 1 : 0.5 }} />
                  {p.discount_pct > 0 && <View style={{ position: 'absolute', top: 4, left: 4, backgroundColor: colors.green, borderRadius: 6, paddingHorizontal: 5, paddingVertical: 1 }}><Text style={{ color: '#fff', fontSize: 10, fontWeight: '800' }}>{`${p.discount_pct}% OFF`}</Text></View>}
                </View>
                <View style={{ flex: 1, gap: 3 }}>
                  {!!p.brand && <Muted>{p.brand}</Muted>}
                  <Body style={{ fontWeight: '600' }}>{p.name}</Body>
                  <Row style={{ gap: 8 }}><Body style={{ fontWeight: '800', fontSize: 16 }}>{inr(p.price)}</Body>{!!p.mrp && Number(p.mrp) > Number(p.price) && <Muted style={{ textDecorationLine: 'line-through' }}>{inr(p.mrp)}</Muted>}</Row>
                  <Muted>per {p.unit}</Muted>
                  {p.in_stock && p.stock_qty <= 5 && <Muted style={{ color: colors.warn, fontWeight: '600' }}>{`Only ${p.stock_qty} left`}</Muted>}
                  <View style={{ alignSelf: 'flex-end', width: 116, marginTop: 4 }}>
                    {!p.in_stock ? <Chip label="Out of stock" tone="danger" /> : qty > 0 ? <Stepper qty={qty} onChange={(n) => add(p, n)} /> : (
                      <Pressable onPress={() => { tap('light'); add(p, 1); }} accessibilityRole="button" accessibilityLabel={`Add ${p.name}`}
                        style={({ pressed }) => ({ minHeight: 40, borderRadius: radius.md, borderWidth: 1.5, borderColor: colors.cta, backgroundColor: pressed ? colors.cta + '1A' : colors.surface, alignItems: 'center', justifyContent: 'center' })}>
                        <Text style={{ color: colors.cta, fontWeight: '800', fontSize: 14 }}>ADD</Text>
                      </Pressable>
                    )}
                  </View>
                </View>
              </View>
            );
          })}
          </Card>}
        {count > 0 && <View style={{ height: 76 + insets.bottom }} />}
      </Screen>
      <BasketBar />
    </View>
  );
}
