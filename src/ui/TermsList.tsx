import React from 'react';
import { View } from 'react-native';
import { colors } from '../lib/theme';
import { Body, Card, inr, Muted } from './kit';
import { day } from './OrderBits';

/** The commercial terms of a promotion, line by line (what a partner agrees to before joining). */
export function TermsList({ t, showIncentive }: { t: any; showIncentive: boolean }) {
  const rows: [string, string | null][] = [
    ['Customer price', `${inr(t.price)}${t.mrp && t.mrp > t.price ? ` (M.R.P. ${inr(t.mrp)}, ${t.discount_pct}% off)` : ''}`],
    ['Customer gets', t.customer_offer],
    ...(showIncentive ? [
      ['Lead that buys', t.allow_lead ? `You earn ${inr(t.lead_incentive)}` : 'Not offered'] as [string, string],
      ['Direct sale', t.allow_direct ? `You earn ${inr(t.sale_incentive)}` : 'Not offered'] as [string, string],
    ] : []),
    ['Stock', t.stock_units == null ? null : `${t.stock_units} units`],
    ['Delivery', t.delivery_by === 'partner' ? 'By the partner shop' : 'By the seller'],
    ['Warranty', t.warranty],
    ['Returns', t.return_policy],
    ['A lead stays yours for', `${t.lead_valid_days} days`],
    ['Offer ends', day(t.valid_until)],
  ];
  return (
    <Card style={{ gap: 8 }}>
      {!!t.description && <Body>{t.description}</Body>}
      {rows.filter(([, v]) => v).map(([k, v]) => (
        <View key={k} style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12, borderTopWidth: 1, borderColor: colors.border, paddingTop: 8 }}>
          <Muted>{k}</Muted><Body style={{ fontWeight: '600', flexShrink: 1, textAlign: 'right' }}>{v}</Body>
        </View>
      ))}
    </Card>
  );
}
