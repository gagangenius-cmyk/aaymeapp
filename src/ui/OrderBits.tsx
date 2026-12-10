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

const STEPS: [string, string][] = [['placed', 'Placed'], ['accepted', 'Accepted'], ['out_for_delivery', 'On the way'], ['delivered', 'Delivered']];

/** Placed → Accepted → On the way → Delivered, with the steps done filled in. A cancelled or rejected order says so instead. */
export function OrderTracker({ status }: { status: string }) {
  if (status === 'cancelled' || status === 'rejected') return null;
  const at = Math.max(0, STEPS.findIndex(([k]) => k === (status === 'dispatched' ? 'out_for_delivery' : status)));
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-start' }} accessibilityLabel={`Order status: ${statusLabel(status)}`}>
      {STEPS.map(([k, label], i) => {
        const done = i <= at;
        return (
          <View key={k} style={{ flex: 1, alignItems: 'center' }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', width: '100%' }}>
              <View style={{ flex: 1, height: 3, backgroundColor: i === 0 ? 'transparent' : i <= at ? colors.green : colors.border }} />
              <View style={{ width: 24, height: 24, borderRadius: 12, backgroundColor: done ? colors.green : colors.surface, borderWidth: 2, borderColor: done ? colors.green : colors.border, alignItems: 'center', justifyContent: 'center' }}>
                {done && <Ionicons name="checkmark" size={14} color="#fff" />}
              </View>
              <View style={{ flex: 1, height: 3, backgroundColor: i === STEPS.length - 1 ? 'transparent' : i < at ? colors.green : colors.border }} />
            </View>
            <Text style={{ fontSize: 11.5, marginTop: 6, color: done ? colors.text : colors.muted, fontWeight: i === at ? '800' : '500', textAlign: 'center' }}>{label}</Text>
          </View>
        );
      })}
    </View>
  );
}
