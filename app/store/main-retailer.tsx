import React, { useEffect, useState } from 'react';
import { Linking, Share, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useQueryClient } from '@tanstack/react-query';
import { api, mediaUrl } from '../../src/lib/api';
import { fieldErrors, useGet, useSend } from '../../src/lib/hooks';
import { colors } from '../../src/lib/theme';
import { Alert } from '../../src/ui/alert';
import { AppText as Text } from '../../src/ui/AppText';
import { day } from '../../src/ui/OrderBits';
import { ProductImage } from '../../src/ui/ProductImage';
import { SearchBar } from '../../src/ui/SearchBar';
import { Body, Button, Card, Chip, Empty, ErrorBox, Field, H2, inr, Loading, Muted, Notice, Row, Screen, Section, Tabs } from '../../src/ui/kit';

const TABS = [['coins', 'My coins'], ['products', 'Their products']] as const;
const STATUS: Record<string, [string, 'ok' | 'warn' | 'danger' | undefined]> = { pending: ['On hold', 'warn'], available: ['Ready', 'ok'], expired: ['Expired', undefined], reversed: ['Reversed', 'danger'] };

/** Minutes and seconds left on a coin code. */
function useLeft(until: string) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);
  const s = Math.max(0, Math.floor((new Date(until).getTime() - now) / 1000));
  return { gone: s === 0, text: `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` };
}

function LiveCode({ r, store, onCancel }: { r: any; store: string; onCancel: () => void }) {
  const left = useLeft(r.expires_at);
  if (left.gone) return null;
  return (
    <Card style={{ alignItems: 'center', gap: 6, borderColor: colors.cta, borderWidth: 1.5 }}>
      <Muted>{`Show this code at ${store}`}</Muted>
      <Text selectable style={{ fontSize: 40, fontWeight: '800', letterSpacing: 8, color: colors.text }}>{r.code}</Text>
      <Body style={{ fontWeight: '700' }}>{`${r.coins} coins = ${inr(r.value)} off`}</Body>
      <Muted>{`Works for ${left.text} more`}</Muted>
      <Button small variant="ghost" title="Cancel this code" onPress={onCancel} />
    </Card>
  );
}

/** One shop's coins: balance, making a code to spend them, and the history. */
function WalletCard({ w }: { w: any }) {
  const qc = useQueryClient();
  const [coins, setCoins] = useState('');
  const [err, setErr] = useState<string | undefined>();
  const v = w.wallet;
  const refresh = () => qc.invalidateQueries({ queryKey: ['/store/main-retailer'] });
  const make = useSend<any>('/store/main-retailer/coins/reserve', { silent: true, onDone: () => { setCoins(''); refresh(); } });
  const live = w.redemptions.filter((r: any) => r.status === 'reserved' && new Date(r.expires_at).getTime() > Date.now());
  async function cancel(id: number) {
    try { await api(`/store/main-retailer/coins/reserve/${id}/cancel`, { method: 'POST', body: {} }); refresh(); } catch (e: any) { Alert.alert('Not cancelled', e.message); }
  }
  const n = Number(coins || 0);
  return (
    <>
      <Card style={{ backgroundColor: colors.navy, borderColor: colors.navy, gap: 4 }}>
        <Text style={{ color: '#FFFFFFB3', fontSize: 13 }}>{`Coins at ${w.store.name}`}</Text>
        <Text style={{ color: '#fff', fontSize: 30, fontWeight: '800' }}>{String(v.available)}</Text>
        <Text style={{ color: '#FFFFFFCC', fontSize: 13 }}>{`Worth ${inr(v.available_value)} · 1 coin = ${inr(v.coin_value)}`}</Text>
      </Card>
      <Row style={{ flexWrap: 'nowrap', alignItems: 'stretch' }}>
        <Card style={{ flex: 1 }}><Muted>On hold</Muted><H2>{String(v.pending)}</H2></Card>
        <Card style={{ flex: 1 }}><Muted>Used</Muted><H2>{String(v.redeemed)}</H2></Card>
        <Card style={{ flex: 1 }}><Muted>Expired</Muted><H2>{String(v.expired)}</H2></Card>
      </Row>
      {v.to_recover > 0 && <Notice tone="warn">{`A refund took back ${v.to_recover} coins you had already used. New coins will cover this first.`}</Notice>}
      {!w.current && <Notice tone="info">You are no longer under this shop, but you can still spend these coins there.</Notice>}
      {live.map((r: any) => <LiveCode key={r.id} r={r} store={w.store.name} onCancel={() => cancel(r.id)} />)}
      {v.available > 0 && (
        <Card style={{ gap: 8 }}>
          <H2>Use coins</H2>
          <Muted>{`Buying at ${w.store.name}? Make a code and show it at their counter. It works for 30 minutes.`}</Muted>
          <Field label="Coins to use" value={coins} onChangeText={(t) => setCoins(t.replace(/\D/g, ''))} keyboardType="number-pad" error={err} />
          {n > 0 && <Muted>{`${n} coins = ${inr(n * Number(v.coin_value))} off`}</Muted>}
          <Row>
            <Button small title="Make a code" loading={make.isPending} disabled={n < 1 || n > v.available} onPress={() => { setErr(undefined); make.mutate({ coins: n, parent_id: w.store.id }, { onError: (e: any) => setErr(fieldErrors(e).coins ?? e.message) }); }} />
            <Button small variant="ghost" title="Use all" onPress={() => setCoins(String(v.available))} />
          </Row>
        </Card>
      )}
      {w.current && (
        <Card style={{ gap: 4 }}>
          <H2>How you earn</H2>
          {w.rules.enabled
            ? <Muted>{`When your customers buy from ${w.store.name} online, you get ${w.rules.coins_per_100} coins for every ₹100. Coins are ready ${w.rules.hold_days ? `${w.rules.hold_days} days after delivery` : 'once the order is delivered and paid'}${w.rules.expiry_days ? ` and expire ${w.rules.expiry_days} days later if not used` : ''}.`}</Muted>
            : <Muted>{`${w.store.name} has not switched coins on yet.`}</Muted>}
        </Card>
      )}
      <Section title="History" />
      {!w.earnings.length && !w.redemptions.length ? <Empty text="Nothing yet." /> : (<>
        {w.earnings.map((e: any) => (
          <Card key={`e${e.id}`}>
            <Row style={{ justifyContent: 'space-between', flexWrap: 'nowrap' }}>
              <View style={{ flex: 1 }}><Body style={{ fontWeight: '700' }}>{`Customer order #${e.order_id}`}</Body><Muted>{`${inr(e.base)} · ${day(e.created_at)}`}</Muted></View>
              <View style={{ alignItems: 'flex-end', gap: 4 }}><Body style={{ fontWeight: '800', color: colors.ok }}>{`+${e.coins}`}</Body><Chip label={STATUS[e.status]?.[0] ?? e.status} tone={STATUS[e.status]?.[1]} /></View>
            </Row>
          </Card>
        ))}
        {w.redemptions.filter((r: any) => r.status === 'redeemed').map((r: any) => (
          <Card key={`r${r.id}`}>
            <Row style={{ justifyContent: 'space-between', flexWrap: 'nowrap' }}>
              <View style={{ flex: 1 }}><Body style={{ fontWeight: '700' }}>Used at the counter</Body><Muted>{day(r.redeemed_at ?? r.created_at)}</Muted></View>
              <View style={{ alignItems: 'flex-end' }}><Body style={{ fontWeight: '800' }}>{`−${r.coins}`}</Body><Muted>{inr(r.value)}</Muted></View>
            </Row>
          </Card>
        ))}
      </>)}
    </>
  );
}

function TheirProducts({ store }: { store: any }) {
  const [find, setFind] = useState('');
  const q = useGet<any>('/store/main-retailer/products', { q: find.trim() || undefined });
  const share = (p: any) => Share.share({ message: `${p.name} at ${store.name}: ${inr(p.price)}${p.mrp && p.mrp > p.price ? ` (M.R.P. ${inr(p.mrp)})` : ''}. Order on the AAYME app, store code ${store.code}.` }).catch(() => {});
  return (
    <>
      <Muted>{`Show these to your customers. When they buy them from ${store.name}, you earn the coins shown.`}</Muted>
      <SearchBar value={find} onChange={setFind} placeholder="Search their products" />
      {q.isLoading ? <Loading /> : q.error ? <ErrorBox error={q.error} retry={q.refetch} /> : !q.data.products.length ? <Empty text="No products yet." /> :
        q.data.products.map((p: any) => (
          <Card key={p.id}>
            <Row style={{ flexWrap: 'nowrap', gap: 12 }}>
              <ProductImage uri={mediaUrl(p.image_url)} size={56} />
              <View style={{ flex: 1, gap: 2 }}>
                <Body style={{ fontWeight: '700' }} >{p.name}</Body>
                <Muted>{`${inr(p.price)}${p.kind === 'service' ? ' · Service' : p.in_stock ? '' : ' · Out of stock'}`}</Muted>
                {p.coins > 0 ? <Chip label={`You earn ${p.coins} coins`} tone="ok" /> : <Muted>No coins on this one</Muted>}
              </View>
              <Ionicons name="share-social-outline" size={22} color={colors.primary} onPress={() => share(p)} accessibilityLabel="Share" />
            </Row>
          </Card>
        ))}
    </>
  );
}

/** Sub Retailer: the Main Retailer they sit under, their coins there, and the Main Retailer's products to recommend. */
export default function MyMainRetailer() {
  const q = useGet<any>('/store/main-retailer');
  const [tab, setTab] = useState<string>('coins');
  if (q.isLoading) return <Screen><Loading /></Screen>;
  if (q.error) return <Screen><ErrorBox error={q.error} retry={q.refetch} /></Screen>;
  const d = q.data;
  const current = d.wallets.find((w: any) => w.current);
  if (!d.wallets.length) return <Screen><Empty text="Your shop is not under a Main Retailer." /></Screen>;
  return (
    <Screen onRefresh={q.refetch} refreshing={q.isRefetching}>
      {current && (
        <Card style={{ gap: 6 }}>
          <Muted>Your Main Retailer</Muted>
          <H2>{current.store.name}</H2>
          {!!current.store.address && <Muted>{current.store.address}</Muted>}
          <Row>
            {d.plan.via === 'main_retailer' && <Chip label="Your shop runs free on their plan" tone="ok" />}
            {!d.plan.active && <Chip label="Their plan is not active" tone="danger" />}
          </Row>
          {!!current.store.phone && <Row><Button small variant="ghost" title="Call" onPress={() => Linking.openURL(`tel:${current.store.phone}`)} /><Button small variant="ghost" title="WhatsApp" onPress={() => Linking.openURL(`https://wa.me/91${current.store.phone}`)} /></Row>}
        </Card>
      )}
      {current && <Tabs options={TABS} value={tab} onChange={setTab} />}
      {tab === 'products' && current ? <TheirProducts store={current.store} /> : d.wallets.map((w: any) => <WalletCard key={w.store.id} w={w} />)}
    </Screen>
  );
}
