import React, { useState } from 'react';
import { Image, Linking, Pressable, ScrollView, Share, View } from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { mediaUrl } from '../lib/api';
import { tr } from '../lib/i18n';
import { colors } from '../lib/theme';
import { AppText as Text } from './AppText';
import { Body, Card, Chip, inr, Muted, Row } from './kit';

const SOCIAL: [string, keyof typeof Ionicons.glyphMap, string][] = [['whatsapp_url', 'logo-whatsapp', '#25D366'], ['instagram_url', 'logo-instagram', '#E1306C'], ['youtube_url', 'logo-youtube', '#FF0000'], ['facebook_url', 'logo-facebook', '#1877F2']];
const GAP = 8;

/**
 * The top of a store as the customer sees it: the shop photos as a banner (one fills the width, two or more sit side by side
 * and scroll), the store's details, then a strip with call, social links and Share Now.
 */
export function StoreHeader({ s }: { s: any }) {
  const [w, setW] = useState(0);
  const photos: { id: number; url: string }[] = s.photos?.length ? s.photos : s.photo_url ? [{ id: 0, url: s.photo_url }] : [];
  const links = SOCIAL.filter(([k]) => !!s[k]);
  const share = () => Share.share({ message: `${s.name}${s.address ? `, ${s.address}` : ''}\n${tr('Order from this shop on AAYME')}: ${s.share_link ?? ''}`.trim() }).catch(() => {});
  const tile = photos.length > 1 ? (w - GAP) / 2 : w;

  return (
    <Card>
      {photos.length > 0 && (
        <View onLayout={(e) => setW(e.nativeEvent.layout.width)}>
          {w > 0 && (photos.length === 1 ? (
            <Image source={{ uri: mediaUrl(photos[0].url)! }} resizeMode="cover" accessibilityLabel={`${s.name} shop`} style={{ width: w, aspectRatio: 16 / 9, borderRadius: 14 }} />
          ) : (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} snapToInterval={tile + GAP} decelerationRate="fast" contentContainerStyle={{ gap: GAP }}>
              {photos.map((p, i) => (
                <Image key={p.id} source={{ uri: mediaUrl(p.url)! }} resizeMode="cover" accessibilityLabel={`${s.name} shop photo ${i + 1}`} style={{ width: tile, aspectRatio: 1.37, borderRadius: 14 }} />
              ))}
            </ScrollView>
          ))}
        </View>
      )}

      <View style={{ gap: 6 }}>
        <Text style={{ fontSize: 22, fontWeight: '900', color: colors.text }}>{s.name}</Text>
        {!!s.description && <Body style={{ color: colors.muted }}>{s.description}</Body>}
        {!!s.address && (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
            <Ionicons name="location" size={16} color={colors.primary} />
            <Body style={{ flex: 1 }}>{s.address}{s.pincode ? `, ${s.pincode}` : ''}</Body>
          </View>
        )}
        <Row>
          {s.delivery_minutes && (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, borderWidth: 1.5, borderColor: colors.ok, borderRadius: 99, paddingHorizontal: 10, paddingVertical: 5 }}>
              <Ionicons name="time-outline" size={15} color={colors.ok} />
              <Text style={{ color: colors.ok, fontWeight: '700', fontSize: 13 }}>{`${s.delivery_minutes.min}-${s.delivery_minutes.max} min`}</Text>
            </View>
          )}
          <View style={{ backgroundColor: s.open_now ? colors.ok : colors.danger, borderRadius: 99, paddingHorizontal: 12, paddingVertical: 6 }}>
            <Text style={{ color: '#fff', fontWeight: '800', fontSize: 13 }}>{s.open_now ? 'Open now' : 'Closed'}</Text>
          </View>
          {s.opens_at && s.closes_at && <Chip label={`${s.opens_at} - ${s.closes_at}`} />}
          {s.distance_km != null && <Chip label={`${s.distance_km} km`} />}
        </Row>
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 6 }}>
          <MaterialCommunityIcons name="moped" size={18} color={colors.text} />
          {s.delivery_enabled ? (
            <View style={{ flex: 1 }}>
              <Body>{`${tr('Delivery')} ${Number(s.delivery_fee) ? inr(s.delivery_fee) : tr('free')}${s.free_delivery_above ? ` · ${tr('Free above')} ${inr(s.free_delivery_above)}` : ''}`}</Body>
              {!!Number(s.min_order) && <Muted>{`${tr('Minimum order')} ${inr(s.min_order)}`}</Muted>}
            </View>
          ) : <Body style={{ flex: 1 }}>No delivery from this store</Body>}
        </View>
      </View>

      <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: colors.primary + '14', borderRadius: 14, paddingVertical: 8, paddingHorizontal: 10, gap: 10 }}>
        <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-evenly', gap: 8 }}>
          {!!s.phone && (
            <Pressable hitSlop={8} onPress={() => Linking.openURL(`tel:${s.phone}`)} accessibilityRole="button" accessibilityLabel="Call the store"
              style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' }}>
              <Ionicons name="call" size={19} color="#fff" />
            </Pressable>
          )}
          {links.map(([k, icon, color]) => (
            <Pressable key={k} hitSlop={8} onPress={() => Linking.openURL(s[k]).catch(() => {})} accessibilityRole="link" accessibilityLabel={k.replace('_url', '')}>
              <Ionicons name={icon} size={30} color={color} />
            </Pressable>
          ))}
        </View>
        {(!!s.phone || links.length > 0) && <View style={{ width: 1.5, height: 28, backgroundColor: colors.text, opacity: 0.4 }} />}
        <Pressable onPress={share} accessibilityRole="button" accessibilityLabel="Share this store"
          style={{ flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: colors.primary, borderRadius: 99, paddingHorizontal: 14, paddingVertical: 9 }}>
          <Ionicons name="share-social" size={18} color="#fff" />
          <Text style={{ color: '#fff', fontWeight: '800' }}>Share Now</Text>
        </Pressable>
      </View>
    </Card>
  );
}
