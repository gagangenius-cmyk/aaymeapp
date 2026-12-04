import React, { useState } from 'react';
import { Image, Pressable, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { useQueryClient } from '@tanstack/react-query';
import { api, imageMime, mediaUrl, uploadRaw } from '../lib/api';
import { colors } from '../lib/theme';
import { Alert } from './alert';
import { Button, H2, Muted, Row } from './kit';

export const MAX_SHOP_PHOTOS = 4;

/** Pick a picture with the camera or from the gallery (null when cancelled or not allowed). */
export async function pickPicture(fromCamera: boolean, aspect: [number, number]) {
  const perm = fromCamera ? await ImagePicker.requestCameraPermissionsAsync() : await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!perm.granted) { Alert.alert('Permission needed', 'Allow access to add a photo.'); return null; }
  const opts: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 0.7, allowsEditing: true, aspect, exif: false };
  const r = fromCamera ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
  return r.canceled ? null : r.assets[0];
}

/**
 * The shop photos (up to 4: front, inside, counter...) customers see as a banner at the top of the store. The first is the cover.
 * `path` is /store/me/photo for the retailer, or /store-helper/:retailerId/photo for whoever onboarded and looks after them.
 */
export function ShopPhotos({ photos, path, refreshKey }: { photos: { id: number; url: string }[] | undefined; path: string; refreshKey: string }) {
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  const list = photos ?? [];
  const refresh = () => qc.invalidateQueries({ queryKey: [refreshKey] });
  async function add(fromCamera: boolean) {
    const img = await pickPicture(fromCamera, [4, 3]); if (!img) return;
    setBusy(true);
    try { await uploadRaw(path, img.uri, imageMime(img.mimeType)); refresh(); }
    catch (e: any) { Alert.alert('Photo not added', e.message); } finally { setBusy(false); }
  }
  const act = (p: { id: number }, i: number) => Alert.alert('Shop photo', undefined, [
    ...(i > 0 ? [{ text: 'Make cover', onPress: () => api(`${path}/${p.id}/cover`, { method: 'POST', body: {} }).then(refresh).catch((e) => Alert.alert('Failed', e.message)) }] : []),
    { text: 'Delete', style: 'destructive' as const, onPress: () => api(`${path}/${p.id}`, { method: 'DELETE' }).then(refresh).catch((e) => Alert.alert('Failed', e.message)) },
    { text: 'Cancel', style: 'cancel' as const },
  ]);
  return (
    <View style={{ gap: 8 }}>
      <H2>{`Shop photos (${list.length}/${MAX_SHOP_PHOTOS})`}</H2>
      {list.length ? (
        <Row>
          {list.map((p, i) => (
            <Pressable key={p.id} onPress={() => act(p, i)} accessibilityRole="button" accessibilityLabel={`Shop photo ${i + 1}`}>
              <Image source={{ uri: mediaUrl(p.url)! }} resizeMode="cover" style={{ width: 120, height: 90, borderRadius: 12, borderWidth: i === 0 ? 2 : 1, borderColor: i === 0 ? colors.primary : colors.border }} />
            </Pressable>
          ))}
        </Row>
      ) : <Muted>No shop photo yet. Customers see these at the top of the store.</Muted>}
      {list.length < MAX_SHOP_PHOTOS && (
        <Row>
          <Button small variant="ghost" title="Take photo" loading={busy} onPress={() => add(true)} />
          <Button small variant="ghost" title="From gallery" loading={busy} onPress={() => add(false)} />
        </Row>
      )}
      <Muted>Add the shop front and the inside. Tap a photo to make it the cover or delete it.</Muted>
    </View>
  );
}
