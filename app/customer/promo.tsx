import React, { useState } from 'react';
import { View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { mediaUrl } from '../../src/lib/api';
import { useGet, useSend } from '../../src/lib/hooks';
import { colors } from '../../src/lib/theme';
import { AppText as Text } from '../../src/ui/AppText';
import { day } from '../../src/ui/OrderBits';
import { ProductImage } from '../../src/ui/ProductImage';
import { Body, Button, Card, ErrorBox, Field, H2, inr, Loading, Muted, Notice, Row, Screen } from '../../src/ui/kit';

/** An offer a shop shared with me (by QR or link): what it is, where to buy it, and asking the seller to call me. */
export default function CustomerPromo() {
  const { code } = useLocalSearchParams<{ code: string }>();
  const router = useRouter();
  const q = useGet<any>(`/customer/promo/${code}`);
  const [need, setNeed] = useState('');
  const [sent, setSent] = useState(false);
  const ask = useSend<any>(`/customer/promo/${code}/interest`, { silent: true, onDone: () => setSent(true) });
  if (q.isLoading) return <Screen><Loading /></Screen>;
  if (q.error) return <Screen><ErrorBox error={q.error} retry={q.refetch} /></Screen>;
  const p = q.data; const t = p.terms;
  return (
    <Screen>
      <Card style={{ gap: 10 }}>
        <ProductImage uri={mediaUrl(p.image_url)} />
        <H2>{p.title}</H2>
        <Row style={{ alignItems: 'baseline' }}>
          <Text style={{ fontSize: 24, fontWeight: '800', color: colors.text }}>{inr(t.price)}</Text>
          {!!t.mrp && t.mrp > t.price && <Muted style={{ textDecorationLine: 'line-through' }}>{inr(t.mrp)}</Muted>}
          {t.discount_pct > 0 && <Text style={{ color: colors.ok, fontWeight: '700' }}>{`${t.discount_pct}% off`}</Text>}
        </Row>
        {!!t.customer_offer && <Notice tone="ok">{t.customer_offer}</Notice>}
        {!!t.description && <Body>{t.description}</Body>}
        {!!t.warranty && <Muted>{`Warranty: ${t.warranty}`}</Muted>}
        {!!t.return_policy && <Muted>{`Returns: ${t.return_policy}`}</Muted>}
        <Muted>{`Offer ends ${day(t.valid_until)}`}</Muted>
      </Card>
      {p.store && (
        <Card style={{ gap: 4 }}>
          <Muted>Sold by</Muted>
          <Body style={{ fontWeight: '700' }}>{p.store.name}</Body>
          {!!p.store.address && <Muted>{p.store.address}</Muted>}
          {!!p.recommended_by && <Muted>{`Recommended by ${p.recommended_by}`}</Muted>}
          <Button small variant="ghost" title="Open the store" onPress={() => router.push({ pathname: '/customer/store', params: { id: String(p.store.id) } })} />
        </Card>
      )}
      {!p.running ? <Notice tone="warn">This offer has ended.</Notice> : sent ? (
        <Notice tone="ok">Done. The shop will call you soon on your registered mobile number.</Notice>
      ) : (
        <Card style={{ gap: 8 }}>
          <H2>Interested?</H2>
          <Muted>The shop calls you on your registered mobile number. Your number is shared only with this seller, for this offer.</Muted>
          <Field label="Anything to tell them (optional)" value={need} onChangeText={setNeed} placeholder="For example colour, EMI, best time to call" />
          <Button title="I'm interested, call me" loading={ask.isPending} onPress={() => ask.mutate(need.trim() ? { need: need.trim() } : {})} />
        </Card>
      )}
      <View style={{ height: 8 }} />
    </Screen>
  );
}
