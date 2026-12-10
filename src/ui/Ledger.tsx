import React from 'react';
import { View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../lib/theme';
import { AppText as Text } from './AppText';
import { inr } from './kit';

/*
 * Khata (ledger) pieces shared by the retailer's and the distributor's views: the balance card, and one entry as a row
 * that says in plain words what happened and whether it raised (red, up) or lowered (green, down) what is owed.
 */
const KIND: Record<string, { label: string; up: boolean | null }> = {
  invoice: { label: 'Bill', up: true },
  debit_note: { label: 'Debit note', up: true },
  payment_cash: { label: 'Payment received', up: false },
  payment_online: { label: 'Online payment', up: false },
  payment: { label: 'Payment', up: false },
  credit_note: { label: 'Credit note', up: false },
  reversal: { label: 'Reversal', up: null },
};
export const ledgerLabel = (type: string) => KIND[type]?.label ?? type.replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase());

/** Big balance card: what is owed now. */
export function BalanceCard({ due, children }: { due: number | string; children?: React.ReactNode }) {
  const owed = Number(due) > 0;
  return (
    <View style={{ backgroundColor: owed ? colors.navy : colors.green, borderRadius: 16, padding: 16, gap: 6 }}>
      <Text style={{ color: '#FFFFFFB3', fontSize: 13 }}>{owed ? 'Balance due' : 'All settled'}</Text>
      <Text style={{ color: '#fff', fontSize: 28, fontWeight: '800', letterSpacing: -0.5 }}>{inr(due)}</Text>
      {children}
    </View>
  );
}

/** One khata entry. `meta` is the small grey line (date, order, mode...); `footer` holds actions or a dispute chip. */
export function LedgerRow({ t, meta, footer, first }: { t: any; meta: string; footer?: React.ReactNode; first?: boolean }) {
  const k = KIND[t.type];
  const up = k?.up;
  const c = up === true ? colors.danger : up === false ? colors.green : colors.muted;
  return (
    <View style={{ flexDirection: 'row', gap: 12, paddingVertical: 12, borderTopWidth: first ? 0 : 1, borderColor: colors.border }}>
      <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: c + '14', alignItems: 'center', justifyContent: 'center' }}>
        <Ionicons name={up === true ? 'arrow-up' : up === false ? 'arrow-down' : 'swap-horizontal'} size={20} color={c} />
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
          <Text style={{ color: colors.text, fontWeight: '700', fontSize: 15, flex: 1 }}>{ledgerLabel(t.type)}</Text>
          <Text style={{ color: c, fontWeight: '800', fontSize: 15 }}>{`${up === true ? '+' : up === false ? '−' : ''}${inr(t.amount)}`}</Text>
        </View>
        <Text style={{ color: colors.muted, fontSize: 12.5, lineHeight: 18 }}>{meta}</Text>
        <Text style={{ color: colors.muted, fontSize: 12.5 }}>{`Balance after: ${inr(t.balance_after)}`}</Text>
        {footer}
      </View>
    </View>
  );
}
