import React from 'react';
import { Pressable, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { cartCount, cartTotal, useStoreCart } from '../lib/storeCart';
import { colors, radius, shadow } from '../lib/theme';
import { AppText as Text } from './AppText';
import { tap } from './motion';
import { inr } from './kit';

/** The "View basket" button that floats above the tab bar while the basket has something in it. `tabs` is true on screens that have the bottom tabs. */
export function BasketBar({ tabs }: { tabs?: boolean }) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const cart = useStoreCart();
  const n = cartCount(cart);
  if (!n) return null;
  return (
    <View pointerEvents="box-none" style={{ position: 'absolute', left: 12, right: 12, bottom: (tabs ? 76 : 12) + insets.bottom }}>
      <Pressable onPress={() => { tap('light'); router.push('/customer/cart'); }} accessibilityRole="button" accessibilityLabel={`View basket, ${n} items, ${inr(cartTotal(cart))}`}
        style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 58, paddingHorizontal: 16, borderRadius: radius.lg, backgroundColor: colors.cta, opacity: pressed ? 0.9 : 1, ...shadow, elevation: 6 })}>
        <View style={{ width: 36, height: 36, borderRadius: 10, backgroundColor: '#FFFFFF26', alignItems: 'center', justifyContent: 'center' }}><Ionicons name="basket" size={20} color="#fff" /></View>
        <View style={{ flex: 1 }}>
          <Text style={{ color: '#fff', fontWeight: '800', fontSize: 15 }}>{`${n} ${n === 1 ? 'item' : 'items'} · ${inr(cartTotal(cart))}`}</Text>
          <Text numberOfLines={1} style={{ color: '#FFFFFFCC', fontSize: 12 }}>{cart.store_name}</Text>
        </View>
        <Text style={{ color: '#fff', fontWeight: '800', fontSize: 15 }}>View basket</Text>
        <Ionicons name="chevron-forward" size={18} color="#fff" />
      </Pressable>
    </View>
  );
}
