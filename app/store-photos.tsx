import React, { useState } from 'react';
import { BANNER_ASPECT, BANNER_HINT, BANNER_RATIO } from '../src/lib/banner';
import { Image } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { goBack } from '../src/lib/nav';
import { useQueryClient } from '@tanstack/react-query';
import { imageMime, mediaUrl, uploadRaw } from '../src/lib/api';
import { useGet } from '../src/lib/hooks';
import { Alert } from '../src/ui/alert';
import { pickPicture, ShopPhotos } from '../src/ui/ShopPhoto';
import { StorePhotos } from '../src/ui/StorePhotos';
import { Body, Button, Card, Chip, Empty, ErrorBox, H1, H2, Loading, Muted, Row, Screen } from '../src/ui/kit';
import { SearchBar } from '../src/ui/SearchBar';

/**
 * Pictures for one retailer's store, put up by whoever onboarded them and works with them (distributor, their employee,
 * or the company employee): the shop photo, product photos, offer banners and paid banner pictures.
 */
export default function StorePhotosForRetailer() {
  const { retailer_id, created } = useLocalSearchParams<{ retailer_id: string; created?: string }>();
  const rid = Number(retailer_id);
  const key = `/store-helper/${rid}`;
  const q = useGet<any>(key);
  const qc = useQueryClient();
  const router = useRouter();
  const [open, setOpen] = useState<number | null>(null);
  const [find, setFind] = useState('');
  const [busy, setBusy] = useState<string | null>(null);

  async function banner(kind: 'offers' | 'banners', id: number) {
    const img = await pickPicture(false, BANNER_ASPECT); if (!img) return;
    setBusy(`${kind}${id}`);
    try { await uploadRaw(`${key}/${kind}/${id}/image`, img.uri, imageMime(img.mimeType)); qc.invalidateQueries({ queryKey: [key] }); }
    catch (e: any) { Alert.alert('Picture not added', e.message); } finally { setBusy(null); }
  }

  if (q.isLoading) return <Screen><Loading /></Screen>;
  if (q.error) return <Screen><ErrorBox error={q.error} retry={q.refetch} /></Screen>;
  const { store, products, offers, banners } = q.data;
  const t = find.trim().toLowerCase();
  const shown = (products as any[]).filter((p) => !t || `${p.name} ${p.brand ?? ''} ${p.category ?? ''}`.toLowerCase().includes(t));
  const missing = (products as any[]).filter((p) => !p.images.length).length;

  return (
    <Screen onRefresh={q.refetch} refreshing={q.isRefetching}>
      <H1>{store.name}</H1>
      <Muted>{[store.address, store.pincode].filter(Boolean).join(', ')}{store.code ? ` · Store code ${store.code}` : ''}</Muted>
      {created === '1' && <Card><Body style={{ fontWeight: '700' }}>Retailer created</Body><Muted>Add the shop photo now: take it with the camera or choose from the gallery. The first photo is the cover customers see.</Muted></Card>}
      <Card><ShopPhotos photos={store.photos} path={`${key}/photo`} refreshKey={key} /></Card>
      {created === '1' && <>
        <Muted>Photos are saved as soon as you add them. There is nothing more to submit.</Muted>
        <Button title="Done" onPress={() => goBack(router)} />
      </>}

      <H2>{`Products (${products.length})`}</H2>
      {missing > 0 && <Muted>{`${missing} without a photo (shown first)`}</Muted>}
      {!products.length ? <Empty text="This store has no products yet. The retailer adds products; you can then add their photos here." /> : (
        <>
          <SearchBar value={find} onChange={setFind} placeholder="Name, brand or category" />
          {shown.map((p: any) => (
            <Card key={p.id} onPress={open === p.id ? undefined : () => setOpen(p.id)}>
              <Row style={{ justifyContent: 'space-between' }}>
                <Body style={{ fontWeight: '700', flex: 1 }}>{p.name}</Body>
                <Chip label={p.images.length ? `${p.images.length} photo${p.images.length === 1 ? '' : 's'}` : 'No photo'} tone={p.images.length ? 'ok' : 'warn'} />
              </Row>
              <Muted>{[p.brand, p.category, `₹${p.price}`].filter(Boolean).join(' · ')}</Muted>
              {open === p.id ? <StorePhotos productId={p.id} images={p.images} base={`${key}/products`} refreshKey={key} />
                : <Muted>Tap to add photos</Muted>}
            </Card>
          ))}
        </>
      )}

      <H2>Offer banners</H2>
      {!offers.length ? <Empty text="No offers yet. The retailer creates offers; you can add their banner pictures here." /> : offers.map((o: any) => (
        <Card key={o.id}>
          <Row style={{ justifyContent: 'space-between' }}><Body style={{ fontWeight: '700', flex: 1 }}>{o.title}</Body><Chip label={o.is_active ? 'Showing' : 'Hidden'} tone={o.is_active ? 'ok' : 'danger'} /></Row>
          {!!o.image_url && <Image source={{ uri: mediaUrl(o.image_url)! }} resizeMode="cover" style={{ width: '100%', aspectRatio: BANNER_RATIO, borderRadius: 16 }} />}
          <Button small variant="ghost" title={o.image_url ? 'Change banner' : 'Add banner picture'} loading={busy === `offers${o.id}`} onPress={() => banner('offers', o.id)} />
        </Card>
      ))}

      {!!banners.length && <H2>Advertising banners</H2>}
      {banners.map((a: any) => (
        <Card key={a.id}>
          <Row style={{ justifyContent: 'space-between' }}><Body style={{ fontWeight: '700', flex: 1 }}>{a.title}</Body><Chip label={a.status} /></Row>
          {!!a.image_url && <Image source={{ uri: mediaUrl(a.image_url)! }} resizeMode="cover" style={{ width: '100%', aspectRatio: BANNER_RATIO, borderRadius: 16 }} />}
          {a.can_change ? <Button small variant="ghost" title={a.image_url ? 'Change banner' : 'Add banner picture'} loading={busy === `banners${a.id}`} onPress={() => banner('banners', a.id)} />
            : <Muted>Already sent for approval: the picture cannot change now.</Muted>}
        </Card>
      ))}
      <Muted>{BANNER_HINT}</Muted>
      <Button title="Done" onPress={() => goBack(router)} />
    </Screen>
  );
}
