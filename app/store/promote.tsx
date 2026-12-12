import React, { useState } from 'react';
import { View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { mediaUrl } from '../../src/lib/api';
import { useGet } from '../../src/lib/hooks';
import { colors } from '../../src/lib/theme';
import { AppText as Text } from '../../src/ui/AppText';
import { LeadCard } from '../../src/ui/LeadCard';
import { day } from '../../src/ui/OrderBits';
import { ProductImage } from '../../src/ui/ProductImage';
import { Body, Button, Card, Chip, Empty, ErrorBox, inr, Loading, Muted, Notice, Row, Screen, Tabs } from '../../src/ui/kit';

const TABS = [['offers', 'Offers for me'], ['joined', 'Joined'], ['mine', 'My promotions'], ['leads', 'Leads']] as const;
const METHOD: Record<string, string> = { same: 'My pincode', selected: 'Chosen pincodes', nearby: 'Nearby', district: 'My district', state: 'My state' };

const earnText = (o: any) => [o.lead_incentive != null ? `${inr(o.lead_incentive)} per lead` : null, o.sale_incentive != null ? `${inr(o.sale_incentive)} per sale` : null].filter(Boolean).join(' · ');

function OfferCard({ o, onPress, extra }: { o: any; onPress: () => void; extra?: React.ReactNode }) {
  return (
    <Card onPress={onPress}>
      <Row style={{ flexWrap: 'nowrap', gap: 12, alignItems: 'flex-start' }}>
        <ProductImage uri={mediaUrl(o.image_url)} size={64} />
        <View style={{ flex: 1, gap: 3 }}>
          <Body style={{ fontWeight: '700' }}>{o.title}</Body>
          <Muted>{`${o.owner_shop ?? 'Shop'} · ${inr(o.price)}${o.mrp && o.mrp > o.price ? ` (M.R.P. ${inr(o.mrp)})` : ''}`}</Muted>
          <Text style={{ color: colors.ok, fontWeight: '700', fontSize: 13 }}>{`You earn ${earnText(o)}`}</Text>
          <Muted>{`Until ${day(o.valid_until)}`}</Muted>
          {extra}
        </View>
      </Row>
    </Card>
  );
}

function Leads() {
  const [side, setSide] = useState<string>('in');
  const [status, setStatus] = useState<string>('open');
  const incoming = useGet<any>('/store/leads/incoming', { status }, side === 'in');
  const mine = useGet<any>('/store/leads/mine', undefined, side === 'out');
  const q = side === 'in' ? incoming : mine;
  return (
    <>
      <Tabs options={[['in', 'Received'], ['out', 'Brought by me']]} value={side} onChange={setSide} />
      {side === 'in' && <Tabs options={[['open', 'Open'], ['won', 'Sold'], ['lost', 'Not sold'], ['expired', 'Expired'], ['all', 'All']]} value={status} onChange={setStatus} />}
      {side === 'out' && mine.data && (
        <Row style={{ flexWrap: 'nowrap', alignItems: 'stretch' }}>
          <Card style={{ flex: 1 }}><Muted>Earned</Muted><Body style={{ fontWeight: '800', fontSize: 20 }}>{inr(mine.data.totals.earned)}</Body></Card>
          <Card style={{ flex: 1 }}><Muted>Sold / brought</Muted><Body style={{ fontWeight: '800', fontSize: 20 }}>{`${mine.data.totals.won} / ${mine.data.totals.total}`}</Body></Card>
        </Row>
      )}
      {side === 'out' && <Muted>Earnings are paid out once the incentive wallet starts. Each sale is recorded here.</Muted>}
      {q.isLoading ? <Loading /> : q.error ? <ErrorBox error={q.error} retry={q.refetch} /> : !q.data.leads.length ? <Empty text={side === 'in' ? 'No leads here.' : 'You have not brought any customers yet.'} /> :
        q.data.leads.map((l: any) => <LeadCard key={l.id} l={l} owner={side === 'in'} />)}
    </>
  );
}

/** Business promotions: offers other shops want help selling, the ones I joined, my own promotions, and leads. */
export default function Promote() {
  const router = useRouter();
  const params = useLocalSearchParams<{ tab?: string }>();
  const [tab, setTab] = useState<string>(params.tab ?? 'offers');
  const offers = useGet<any>('/store/offers', undefined, tab === 'offers' || tab === 'joined');
  const mine = useGet<any>('/store/promotions/mine', undefined, tab === 'mine');
  const q = tab === 'mine' ? mine : offers;
  return (
    <Screen onRefresh={q.refetch} refreshing={q.isRefetching}>
      <Tabs options={TABS} value={tab} onChange={setTab} />
      {tab === 'leads' ? <Leads /> : q.isLoading ? <Loading /> : q.error ? <ErrorBox error={q.error} retry={q.refetch} /> : tab === 'offers' ? (<>
        <Muted>{`Shops near you that want help selling. Join an offer, share it with your customers, and earn on every lead or sale.${offers.data.area?.pincode ? ` Your pincode: ${offers.data.area.pincode}.` : ''}`}</Muted>
        {!offers.data.offers.length ? <Empty text="No offers for your area right now. Check again later." /> :
          offers.data.offers.map((o: any) => <OfferCard key={o.id} o={o} onPress={() => router.push({ pathname: '/store/offer', params: { id: String(o.id) } })} />)}
      </>) : tab === 'joined' ? (<>
        {!offers.data.joined.length ? <Empty text="You have not joined any offer yet." /> :
          offers.data.joined.map((o: any) => (
            <OfferCard key={o.id} o={o} onPress={() => router.push({ pathname: '/store/offer', params: { id: String(o.id) } })}
              extra={<Row>{o.status !== 'active' && <Chip label="Paused by the shop" tone="warn" />}{o.new_terms && <Chip label="New terms to accept" tone="warn" />}<Chip label={`Code ${o.referral_code}`} /></Row>} />
          ))}
      </>) : (<>
        <Button title="+ Promote a product" onPress={() => router.push('/store/promotion-form')} />
        <Muted>Other shops share your product with their customers. You pay them only for a lead that buys, or for a sale.</Muted>
        {!mine.data.promotions.length ? <Empty text="No promotions yet." /> : mine.data.promotions.map((p: any) => (
          <Card key={p.id} onPress={() => router.push({ pathname: '/store/promotion', params: { id: String(p.id) } })}>
            <Row style={{ flexWrap: 'nowrap', gap: 12, alignItems: 'flex-start' }}>
              <ProductImage uri={mediaUrl(p.image_url)} size={64} />
              <View style={{ flex: 1, gap: 3 }}>
                <Row style={{ justifyContent: 'space-between', flexWrap: 'nowrap' }}>
                  <Body style={{ fontWeight: '700', flex: 1 }}>{p.title}</Body>
                  <Chip label={p.expired ? 'Ended' : p.status === 'active' ? 'Running' : p.status === 'paused' ? 'Paused' : 'Ended'} tone={p.status === 'active' && !p.expired ? 'ok' : 'warn'} />
                </Row>
                <Muted>{`${inr(p.price)} · ${METHOD[p.target_method] ?? p.target_method} · until ${day(p.valid_until)}`}</Muted>
                <Muted>{`${p.partners} partners · ${p.open_leads} open leads · ${p.won_leads} sold`}</Muted>
              </View>
            </Row>
          </Card>
        ))}
      </>)}
      {tab === 'offers' && !!offers.data?.joined?.some((o: any) => o.new_terms) && <Notice tone="warn">Some offers you joined have new terms. Open them in "Joined".</Notice>}
    </Screen>
  );
}

