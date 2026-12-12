import React from 'react';
import { Pressable, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../lib/theme';
import { AppText as Text } from './AppText';

/** Round icon button with a caption under it (Call, WhatsApp...), for actions on a contact card. */
export function IconAction({ icon, label, color, onPress }: { icon: keyof typeof Ionicons.glyphMap; label: string; color: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} style={({ pressed }) => ({ flex: 1, alignItems: 'center', gap: 4, paddingVertical: 6, opacity: pressed ? 0.6 : 1 })}>
      <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: color + '14', alignItems: 'center', justifyContent: 'center' }}><Ionicons name={icon} size={20} color={color} /></View>
      <Text style={{ fontSize: 11.5, color: colors.text, fontWeight: '600' }} numberOfLines={1}>{label}</Text>
    </Pressable>
  );
}

export const initials = (n: string) => n.trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase()).join('') || '?';

/** A round avatar with someone's initials. */
export function Avatar({ name, color = colors.primary }: { name: string; color?: string }) {
  return (
    <View style={{ width: 46, height: 46, borderRadius: 23, backgroundColor: color + '18', alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ color, fontWeight: '800', fontSize: 16 }}>{initials(name)}</Text>
    </View>
  );
}
