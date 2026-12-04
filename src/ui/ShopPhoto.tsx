import React, { useState } from 'react';
import { Image, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { useQueryClient } from '@tanstack/react-query';
import { api, imageMime, mediaUrl, uploadRaw } from '../lib/api';
import { colors } from '../lib/theme';
import { Alert } from './alert';
import { Button, H2, Muted, Row } from './kit';

/** Pick a picture with the camera or from the gallery (null when cancelled or not allowed). */
export async function pickPicture(fromCamera: boolean, aspect: [number, number]) {
  const perm = fromCamera ? await ImagePicker.requestCameraPermissionsAsync() : await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!perm.granted) { Alert.alert('Permission needed', 'Allow access to add a photo.'); return null; }
  const opts: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 0.7, allowsEditing: true, aspect, exif: false };
  const r = fromCamera ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
  return r.canceled ? null : r.assets[0];
}

/**
 * The shop photo customers see at the top of the store. `path` is /store/me/photo for the retailer,
 * or /store-helper/:retailerId/photo for whoever onboarded and looks after them.
 */
export function ShopPhoto({ url, path, refreshKey }: { url: string | null | undefined; path: string; refreshKey: string }) {
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  const refresh = () => qc.invalidateQueries({ queryKey: [refreshKey] });
  async function add(fromCamera: boolean) {
    const img = await pickPicture(fromCamera, [16, 9]); if (!img) return;
    setBusy(true);
    try { await uploadRaw(path, img.uri, imageMime(img.mimeType)); refresh(); }
    catch (e: any) { Alert.alert('Photo not added', e.message); } finally { setBusy(false); }
  }
  const remove = () => Alert.alert('Remove the shop photo?', undefined, [
    { text: 'Cancel', style: 'cancel' },
    { text: 'Remove', style: 'destructive', onPress: () => api(path, { method: 'DELETE' }).then(refresh).catch((e) => Alert.alert('Failed', e.message)) },
  ]);
  return (
    <View style={{ gap: 8 }}>
      <H2>Shop photo</H2>
      {url ? <Image source={{ uri: mediaUrl(url)! }} resizeMode="cover" style={{ width: '100%', aspectRatio: 16 / 9, borderRadius: 12, backgroundColor: colors.border }} />
        : <Muted>No shop photo yet. Customers see it at the top of the store.</Muted>}
      <Row>
        <Button small variant="ghost" title="Take photo" loading={busy} onPress={() => add(true)} />
        <Button small variant="ghost" title="From gallery" loading={busy} onPress={() => add(false)} />
        {!!url && <Button small variant="danger" title="Remove" onPress={remove} />}
      </Row>
      <Muted>A wide photo of the shop front (16:9) looks best.</Muted>
    </View>
  );
}
