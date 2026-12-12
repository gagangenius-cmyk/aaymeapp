import React, { useState } from 'react';
import { Linking, View } from 'react-native';
import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { api } from '../lib/api';
import { colors } from '../lib/theme';
import { Alert } from './alert';
import { IconAction } from './IconAction';
import { Body, Button, Card, Chip, Field, inr, Muted, Row } from './kit';
import { day } from './OrderBits';

export const LEAD_STATUS: Record<string, [string, 'ok' | 'warn' | 'danger' | undefined]> = {
  new: ['New', 'warn'], contacted: ['Contacted', undefined], won: ['Sold', 'ok'], lost: ['Not sold', 'danger'], expired: ['Expired', undefined],
};

/**
 * One lead. The seller (owner) can call the customer and record what happened; the partner who brought it sees how it is going
 * and what they earned.
 */
export function LeadCard({ l, owner }: { l: any; owner: boolean }) {
  const qc = useQueryClient();
  const router = useRouter();
  const [selling, setSelling] = useState(false);
  const [amount, setAmount] = useState('');
  const [busy, setBusy] = useState(false);
  const open = l.status === 'new' || l.status === 'contacted';
  async function set(status: 'contacted' | 'won' | 'lost', extra: Record<string, unknown> = {}) {
    setBusy(true);
    try {
      await api(`/store/leads/${l.id}/status`, { body: { status, ...extra } });
      ['/store/leads/incoming', '/store/promotions/mine', '/store/promotion'].forEach((k) => qc.invalidateQueries({ queryKey: [k] }));
      qc.invalidateQueries({ queryKey: [`/store/promotions/${l.promotion_id}`] });
      setSelling(false);
    } catch (e: any) { Alert.alert('Not saved', e.message); } finally { setBusy(false); }
  }
  const st = LEAD_STATUS[l.status] ?? [l.status, undefined];
  return (
    <Card style={{ gap: 8 }}>
      <Row style={{ justifyContent: 'space-between', flexWrap: 'nowrap' }}>
        <View style={{ flex: 1, gap: 2 }}>
          <Body style={{ fontWeight: '700' }}>{l.customer_name}</Body>
          <Muted>{`${l.customer_phone}${l.title ? ` · ${l.title}` : ''}`}</Muted>
          <Muted>{owner ? `From ${l.partner_shop ?? 'a partner'}${l.source === 'customer_link' ? ' (customer used their link)' : ''}` : `For ${l.owner_shop ?? 'the shop'}`}</Muted>
          {!!l.need && <Muted>{`Needs: ${l.need}`}</Muted>}
          <Muted>{open ? `Valid until ${day(l.expires_at)}` : `${day(l.closed_at ?? l.created_at)}`}</Muted>
        </View>
        <View style={{ alignItems: 'flex-end', gap: 4 }}>
          <Chip label={st[0]} tone={st[1]} />
          <Chip label={l.kind === 'direct' ? 'Order' : 'Lead'} />
          {l.status === 'won' && <Body style={{ fontWeight: '800', color: colors.ok }}>{owner ? `Pay ${inr(l.incentive)}` : `+${inr(l.incentive)}`}</Body>}
        </View>
      </Row>
      {owner && (
        <View style={{ flexDirection: 'row', borderTopWidth: 1, borderColor: colors.border, paddingTop: 6 }}>
          <IconAction icon="call" label="Call" color={colors.primary} onPress={() => Linking.openURL(`tel:${l.customer_phone}`)} />
          <IconAction icon="logo-whatsapp" label="WhatsApp" color="#1DA851" onPress={() => Linking.openURL(`https://wa.me/91${l.customer_phone}`)} />
          {l.status === 'new' && <IconAction icon="chatbubble-ellipses-outline" label="Contacted" color="#8E44AD" onPress={() => set('contacted')} />}
          {open && <IconAction icon="checkmark-circle-outline" label="Sold" color={colors.ok} onPress={() => setSelling(true)} />}
          {open && <IconAction icon="close-circle-outline" label="Not sold" color={colors.danger} onPress={() => Alert.alert('Not sold?', 'The partner is told, and another shop may bring this customer later.', [{ text: 'Cancel', style: 'cancel' }, { text: 'Not sold', style: 'destructive', onPress: () => set('lost') }])} />}
        </View>
      )}
      {!owner && (l.status === 'lost' || l.status === 'expired' || l.status === 'won') && (
        <Button small variant="ghost" title="Report a problem" onPress={() => router.push({ pathname: '/store/disputes', params: { kind: 'lead', ref: String(l.id) } })} />
      )}
      {selling && (
        <>
          <Field label="Sale amount (optional, ₹)" value={amount} onChangeText={(v) => setAmount(v.replace(/[^\d.]/g, ''))} keyboardType="decimal-pad" />
          <Muted>The partner earns the incentive they accepted for this offer.</Muted>
          <Row>
            <Button small title="Mark as sold" loading={busy} onPress={() => set('won', amount ? { sale_amount: amount } : {})} />
            <Button small variant="ghost" title="Cancel" onPress={() => setSelling(false)} />
          </Row>
        </>
      )}
    </Card>
  );
}
