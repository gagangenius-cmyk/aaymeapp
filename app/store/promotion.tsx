import React, { useState } from 'react';
import { Linking, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { api, mediaUrl } from '../../src/lib/api';
import { useGet } from '../../src/lib/hooks';
import { colors } from '../../src/lib/theme';
import { Alert } from '../../src/ui/alert';
import { LeadCard } from '../../src/ui/LeadCard';
import { day } from '../../src/ui/OrderBits';
import { ProductImage } from '../../src/ui/ProductImage';
import { TermsList } from '../../src/ui/TermsList';
import { Body, Button, Card, Chip, Empty, ErrorBox, H2, Loading, Muted, Notice, Row, Screen, Tabs } from '../../src/ui/kit';

const METHOD: Record<string, string> = { same: 'Shops in my pincode', selected: 'Shops in chosen pincodes', nearby: 'Shops nearby', district: 'Shops in my district', state: 'Shops in my state' };

/** One of my promotions: its terms, who joined, the leads, and pausing or ending it. */
export default function PromotionDetail() {
  const { id, reached } = useLocalSearchParams<{ id: string; reached?: string }>();
  const router = useRouter();
  const qc = useQueryClient();
  const q = useGet<any>(`/store/promotions/${id}`);
  const [tab, setTab] = useState<string>('leads');
  if (q.isLoading) return <Screen><Loading /></Screen>;
  if (q.error) return <Screen><ErrorBox error={q.error} retry={q.refetch} /></Screen>;
  const p = q.data; const t = p.target;
  async function status(s: 'active' | 'paused' | 'ended') {
    const go = async () => {
      try { await api(`/store/promotions/${id}/status`, { body: { status: s } }); q.refetch(); qc.invalidateQueries({ queryKey: ['/store/promotions/mine'] }); }
      catch (e: any) { Alert.alert('Not changed', e.message); }
    };
    if (s === 'ended') Alert.alert('End this offer?', 'Partners cannot bring new leads. Leads already brought can still be closed. This cannot be undone.', [{ text: 'Cancel', style: 'cancel' }, { text: 'End offer', style: 'destructive', onPress: go }]);
    else go();
  }
  const ended = p.status === 'ended' || new Date(p.terms.valid_until).getTime() <= Date.now();
  return (
    <Screen onRefresh={q.refetch} refreshing={q.isRefetching}>
      {reached != null && <Notice tone="ok">{`Published. ${reached} ${reached === '1' ? 'shop was' : 'shops were'} told about it.`}</Notice>}
      <Card style={{ gap: 8 }}>
        <Row style={{ flexWrap: 'nowrap', gap: 12, alignItems: 'flex-start' }}>
          <ProductImage uri={mediaUrl(p.image_url)} size={72} />
          <View style={{ flex: 1, gap: 3 }}>
            <H2>{p.title}</H2>
            <Row><Chip label={ended ? 'Ended' : p.status === 'active' ? 'Running' : 'Paused'} tone={!ended && p.status === 'active' ? 'ok' : 'warn'} /><Chip label={`Version ${p.terms.version}`} /></Row>
            <Muted>{`${METHOD[t.method] ?? t.method}${t.method === 'selected' ? `: ${t.pincodes.join(', ')}` : t.method === 'nearby' ? ` (${t.radius_km} km)` : t.method === 'district' ? `: ${t.district}` : t.method === 'state' ? `: ${t.state}` : `: ${t.main_pincode}`}`}</Muted>
            {!!t.categories.length && <Muted>{`Shops selling ${t.categories.join(', ')}`}</Muted>}
          </View>
        </Row>
        {p.status !== 'ended' && (
          <Row>
            <Button small variant="ghost" title="Edit" onPress={() => router.push({ pathname: '/store/promotion-form', params: { id: String(id) } })} />
            {p.status === 'active' ? <Button small variant="ghost" title="Pause" onPress={() => status('paused')} /> : <Button small variant="ghost" title="Resume" onPress={() => status('active')} />}
            <Button small variant="danger" title="End" onPress={() => status('ended')} />
          </Row>
        )}
      </Card>
      <Tabs options={[['leads', `Leads (${p.leads.length})`], ['partners', `Partners (${p.partners.length})`], ['terms', 'Terms']]} value={tab} onChange={setTab} />
      {tab === 'leads' ? (!p.leads.length ? <Empty text="No leads yet. Partners will send customers here." /> : p.leads.map((l: any) => <LeadCard key={l.id} l={{ ...l, title: undefined }} owner />))
        : tab === 'partners' ? (!p.partners.length ? <Empty text="No shop has joined yet." /> : p.partners.map((x: any) => (
          <Card key={x.id}>
            <Row style={{ justifyContent: 'space-between', flexWrap: 'nowrap' }}>
              <View style={{ flex: 1, gap: 2 }}>
                <Body style={{ fontWeight: '700' }}>{x.shop ?? 'Shop'}</Body>
                <Muted>{`Joined ${day(x.accepted_at)} · terms version ${x.accepted_version}`}</Muted>
                <Muted>{`${x.leads} leads · ${x.won} sold`}</Muted>
              </View>
              <View style={{ alignItems: 'flex-end', gap: 4 }}>
                {x.status !== 'active' && <Chip label="Left" tone="warn" />}
                {x.accepted_version !== p.terms.version && x.status === 'active' && <Chip label="On older terms" tone="warn" />}
                {!!x.phone && <Button small variant="ghost" title="Call" onPress={() => Linking.openURL(`tel:${x.phone}`)} />}
              </View>
            </Row>
          </Card>
        ))) : <TermsList t={p.terms} showIncentive />}
      {tab === 'terms' && <Muted style={{ color: colors.muted }}>Changing the price or what partners earn makes a new version. Shops that already joined keep their terms until they accept the new ones.</Muted>}
    </Screen>
  );
}
