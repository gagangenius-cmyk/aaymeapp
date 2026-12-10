import React from 'react';
import { ScrollView, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../lib/theme';
import { AppText as Text } from './AppText';
import { Chip } from './kit';

/** How an order status reads to people, with its colour and icon: the same everywhere an order is shown. */
const STATUS: Record<string, { label: string; tone?: 'ok' | 'warn' | 'danger'; icon: keyof typeof Ionicons.glyphMap }> = {
  placed: { label: 'New', tone: 'warn', icon: 'time-outline' },
  accepted: { label: 'Accepted', icon: 'checkmark-done-outline' },
  dispatched: { label: 'Dispatched', icon: 'cube-outline' },
  out_for_delivery: { label: 'Out for delivery', icon: 'bicycle-outline' },
  delivered: { label: 'Delivered', tone: 'ok', icon: 'checkmark-circle-outline' },
  rejected: { label: 'Rejected', tone: 'danger', icon: 'close-circle-outline' },
  cancelled: { label: 'Cancelled', tone: 'danger', icon: 'close-circle-outline' },
};
export const statusLabel = (s: string) => STATUS[s]?.label ?? s.replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase());
export const statusTone = (s: string) => STATUS[s]?.tone;

export const StatusChip = ({ status }: { status: string }) => <Chip label={statusLabel(status)} tone={statusTone(status)} />;

/** Round icon for an order in a list, tinted by its status. */
export function StatusIcon({ status }: { status: string }) {
  const t = statusTone(status);
  const c = t ? colors[t] : colors.primary;
  return <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: c + '14', alignItems: 'center', justifyContent: 'center' }}><Ionicons name={STATUS[status]?.icon ?? 'receipt-outline'} size={22} color={c} /></View>;
}

/** "6 Dec, 4:30 pm" — short and readable; the year only when it is not this year. */
export function when(iso: string) {
  const d = new Date(iso);
  const sameYear = d.getFullYear() === new Date().getFullYear();
  return d.toLocaleString('en-IN', { day: 'numeric', month: 'short', ...(sameYear ? {} : { year: 'numeric' }), hour: 'numeric', minute: '2-digit' });
}

/** Status filters in one scrolling line (instead of chips wrapping over several lines). */
export function StatusFilter({ options, value, onChange }: { options: string[]; value: string; onChange: (v: string) => void }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }} style={{ flexGrow: 0 }}>
      {options.map((s) => <Chip key={s || 'all'} label={s ? statusLabel(s) : 'All'} active={value === s} onPress={() => onChange(s)} />)}
    </ScrollView>
  );
}

export const OrderMeta = ({ children }: { children: React.ReactNode }) => <Text style={{ color: colors.muted, fontSize: 13 }} numberOfLines={1}>{children}</Text>;

/** "6 Dec 2026" — a date without the time. */
export function day(iso: string | Date) {
  const d = new Date(iso);
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}
