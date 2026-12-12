import React, { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { api } from '../../src/lib/api';
import { fieldErrors, useGet } from '../../src/lib/hooks';
import { cartTotal, clearCart, setCartQty, useStoreCart } from '../../src/lib/storeCart';
import { Alert } from '../../src/ui/alert';
import { OrderPlaced } from '../../src/ui/OrderPlaced';
import { colors, radius, shadow } from '../../src/lib/theme';
import { ProductImage } from '../../src/ui/ProductImage';
import { Stepper } from '../../src/ui/ProductTile';
import { Body, Button, Card, Empty, Field, H2, inr, Muted, Row, Screen, Notice } from '../../src/ui/kit';

/** The basket: change quantities, give the delivery address, choose cash on delivery or UPI, and place the order. */
export default function Cart() {
  const router = useRouter();
  const qc = useQueryClient();
  const cart = useStoreCart();
  const me = useGet<any>('/customer/me');
  const store = useGet<any>(`/customer/stores/${cart.store_id}`, undefined, !!cart.store_id);
  const [address, setAddress] = useState('');
  const [note, setNote] = useState('');
  const [method, setMethod] = useState<'cod' | 'upi'>('cod');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<any>(null);
  const insets = useSafeAreaInsets();
  useEffect(() => { if (me.data?.address && !address) setAddress(me.data.address); }, [me.data]);  // eslint-disable-line react-hooks/exhaustive-deps
  const s = store.data?.store;
  const subtotal = cartTotal(cart);
  const fee = s && s.delivery_enabled ? (s.free_delivery_above && subtotal >= Number(s.free_delivery_above) ? 0 : Number(s.delivery_fee)) : 0;

  async function place() {
    if (address.trim().length < 3) return Alert.alert('Delivery address', 'Enter the address the order should be delivered to.');
    setBusy(true);
    try {
      const r = await api<any>('/customer/orders', { body: { retailer_id: cart.store_id, items: cart.lines.map((l) => ({ product_id: l.product_id, qty: l.qty })), payment_method: method, address: address.trim(),
        ...(me.data?.lat != null ? { lat: me.data.lat, lng: me.data.lng } : {}), ...(note.trim() ? { note: note.trim() } : {}), ...(cart.referral_code ? { referral_code: cart.referral_code } : {}) } });
      clearCart(); qc.invalidateQueries({ queryKey: ['/customer/orders'] }); setDone(r);
    } catch (e: any) { Alert.alert('Order not placed', e.message); void fieldErrors; } finally { setBusy(false); }
  }

  if (done) return <OrderPlaced order={done} onTrack={() => router.replace('/(customer)/orders')} />;
  if (!cart.lines.length) return <Screen><Empty text="Your basket is empty" /><Button title="Start shopping" onPress={() => router.replace('/(customer)')} /></Screen>;
  const blocked = !s || !s.open_now || Number(s.min_order) > subtotal;
  const setQty = (l: (typeof cart.lines)[number], n: number) => setCartQty({ id: cart.store_id!, name: cart.store_name }, { id: l.product_id, name: l.name, price: l.price, unit: l.unit, image_url: l.image_url, stock_qty: l.max }, Math.min(n, l.max));
  const payOption = (key: 'cod' | 'upi', title: string, hint: string, icon: keyof typeof Ionicons.glyphMap) => {
    const on = method === key;
    return (
      <Pressable key={key} onPress={() => setMethod(key)} accessibilityRole="radio" accessibilityState={{ checked: on }}
        style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: radius.md, borderWidth: on ? 1.5 : 1, borderColor: on ? colors.primary : colors.border, backgroundColor: on ? colors.primary + '0D' : colors.surface }}>
        <Ionicons name={icon} size={22} color={on ? colors.primary : colors.muted} />
        <View style={{ flex: 1 }}><Body style={{ fontWeight: '700' }}>{title}</Body><Muted>{hint}</Muted></View>
        <Ionicons name={on ? 'radio-button-on' : 'radio-button-off'} size={22} color={on ? colors.primary : '#B8C0CC'} />
      </Pressable>
    );
  };
  return (
    <View style={{ flex: 1 }}>
    <Screen>
      <Row style={{ flexWrap: 'nowrap' }}><Ionicons name="storefront" size={18} color={colors.primary} /><H2>{cart.store_name}</H2></Row>
      <Card style={{ gap: 0, paddingVertical: 4 }}>
        {cart.lines.map((l, i) => (
          <View key={l.product_id} style={{ flexDirection: 'row', gap: 12, paddingVertical: 12, borderTopWidth: i ? 1 : 0, borderColor: colors.border }}>
            <ProductImage uri={l.image_url} size={64} />
            <View style={{ flex: 1, gap: 4 }}>
              <Body style={{ fontWeight: '600' }}>{l.name}</Body>
              <Muted>{inr(l.price)} per {l.unit}</Muted>
              <Row style={{ justifyContent: 'space-between', flexWrap: 'nowrap' }}>
                <View style={{ width: 120 }}><Stepper qty={l.qty} onChange={(n) => setQty(l, n)} /></View>
                <Body style={{ fontWeight: '800' }}>{inr(l.price * l.qty)}</Body>
              </Row>
              {l.qty >= l.max && <Muted style={{ color: colors.warn }}>Only {l.max} available</Muted>}
            </View>
          </View>
        ))}
      </Card>

      <H2>Delivery</H2>
      <Field label="Delivery address" value={address} onChangeText={setAddress} multiline style={{ minHeight: 70, textAlignVertical: 'top' }} />
      <Field label="Note for the store (optional)" value={note} onChangeText={setNote} placeholder="e.g. ring the bell, call on arrival" />

      <H2>Payment</H2>
      {payOption('cod', 'Cash on delivery', 'Pay when the order arrives', 'cash-outline')}
      {!!s?.accepts_upi && payOption('upi', 'UPI', 'Pay with any UPI app', 'phone-portrait-outline')}

      <H2>Bill details</H2>
      <Card>
        <Row style={{ justifyContent: 'space-between' }}><Muted>Items total</Muted><Body>{inr(subtotal)}</Body></Row>
        <Row style={{ justifyContent: 'space-between' }}><Muted>Delivery fee</Muted><Body style={!fee ? { color: colors.green, fontWeight: '700' } : undefined}>{fee ? inr(fee) : 'Free'}</Body></Row>
        <View style={{ height: 1, backgroundColor: colors.border, marginVertical: 4 }} />
        <Row style={{ justifyContent: 'space-between' }}><Body style={{ fontWeight: '800' }}>To pay</Body><Body style={{ fontWeight: '800', fontSize: 18 }}>{inr(subtotal + fee)}</Body></Row>
      </Card>
      {s && Number(s.min_order) > subtotal && <Notice tone="warn">The minimum order here is {inr(s.min_order)}. Add {inr(Number(s.min_order) - subtotal)} more.</Notice>}
      {s && !s.open_now && <Notice tone="warn">This store is closed right now.</Notice>}
      <View style={{ height: 76 }} />
    </Screen>
    <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.surface, borderTopWidth: 1, borderColor: colors.border, paddingHorizontal: 16, paddingTop: 10, paddingBottom: 10 + insets.bottom, ...shadow }}>
      <View style={{ flex: 1 }}><Body style={{ fontWeight: '800', fontSize: 18 }}>{inr(subtotal + fee)}</Body><Muted>{method === 'cod' ? 'Cash on delivery' : 'UPI'}</Muted></View>
      <View style={{ flex: 1.3 }}><Button title="Place order" onPress={place} loading={busy} disabled={blocked} /></View>
    </View>
    </View>
  );
}
