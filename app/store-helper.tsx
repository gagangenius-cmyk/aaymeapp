import React, { useState } from 'react';
import { Image, View } from 'react-native';
import { useRouter } from 'expo-router';
import { mediaUrl } from '../src/lib/api';
import { useGet } from '../src/lib/hooks';
import { colors } from '../src/lib/theme';
import { Body, Card, Chip, Empty, ErrorBox, H1, Loading, Muted, Row, Screen } from '../src/ui/kit';
import { SearchBar } from '../src/ui/SearchBar';

/** The retailers I onboarded or look after, to put up their shop and product photos. */
export default function StoreHelper() {
  const router = useRouter();
  const [find, setFind] = useState('');
  const q = useGet<any>('/store-helper/retailers', { q: find.trim() || undefined });
  return (
    <Screen onRefresh={q.refetch} refreshing={q.isRefetching}>
      <H1>Store photos</H1>
      <Muted>Shops you onboarded or look after. Add the shop photo, product photos and banners for them.</Muted>
      <SearchBar value={find} onChange={setFind} placeholder="Shop name, owner name or phone number" />
      {q.isLoading ? <Loading /> : q.error ? <ErrorBox error={q.error} retry={q.refetch} /> : !q.data.retailers.length ? <Empty text="No retailers to show" /> :
        q.data.retailers.map((r: any) => (
          <Card key={r.id} onPress={() => router.push({ pathname: '/store-photos', params: { retailer_id: String(r.id) } })}>
            <Row style={{ alignItems: 'center' }}>
              {r.photo_url ? <Image source={{ uri: mediaUrl(r.photo_url)! }} style={{ width: 64, height: 40, borderRadius: 8 }} />
                : <View style={{ width: 64, height: 40, borderRadius: 8, backgroundColor: colors.border }} />}
              <View style={{ flex: 1 }}>
                <Body style={{ fontWeight: '700' }}>{r.shop_name}</Body>
                <Muted>{r.name} · {r.phone} · {r.pincode}</Muted>
              </View>
            </Row>
            <Row>
              <Chip label={r.photo_url ? 'Shop photo added' : 'No shop photo'} tone={r.photo_url ? 'ok' : 'warn'} />
              {r.products > 0 && <Chip label={r.products_without_photo ? `${r.products_without_photo} of ${r.products} products need a photo` : `All ${r.products} products have photos`} tone={r.products_without_photo ? 'warn' : 'ok'} />}
            </Row>
          </Card>
        ))}
    </Screen>
  );
}
