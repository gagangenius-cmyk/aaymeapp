import React from 'react';
import { View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useGet } from '../../src/lib/hooks';
import { colors } from '../../src/lib/theme';
import { AppText as Text } from '../../src/ui/AppText';
import { OccasionReminder } from '../../src/ui/OccasionReminder';
import { ActionGrid, Button, Card, ErrorBox, H1, H2, inr, Loading, Muted, Notice, Row, Screen, Section } from '../../src/ui/kit';

type Tile = [keyof typeof Ionicons.glyphMap, string, string];
const GROUPS: [string, Tile[]][] = [
  ['Sell', [['barcode', 'Billing', '/store/pos'], ['cart', 'Orders', '/store/orders'], ['bicycle', 'Delivery', '/store/orders?delivery=1'], ['qr-code', 'Store QR', '/store/qr']]],
  ['Catalogue & promotion', [['cube', 'Products', '/store/products'], ['megaphone', 'Offers', '/store/offers'], ['image', 'Advertise', '/store/ads'], ['storefront', 'Store settings', '/store/settings']]],
  ['Customers & money', [['people', 'Customers', '/store/customers'], ['book', 'Day book', '/store/daybook'], ['stats-chart', 'Reports', '/store/reports'], ['git-network', 'Network Income', '/store/network']]],
];

/** Business Network tiles: a Sub Retailer sees its Main Retailer; any other shop can add Sub Retailers and run coins. */
const networkGroup = (n: any): [string, Tile[]] => n?.role === 'sub'
  ? ['Business network', [['ribbon', 'My Main Retailer', '/store/main-retailer'], ['briefcase', 'Business offers', '/store/promote'], ['trending-up', 'Promote', '/store/promote?tab=mine'], ['people-circle', 'Leads', '/store/promote?tab=leads'], ['wallet', 'Incentives', '/store/incentives'], ['hand-left', 'Claims', '/store/disputes']]]
  : ['Business network', [['git-branch', 'Sub Retailers', '/store/subs'], ['medal', 'Coins & codes', '/store/coins'], ['briefcase', 'Business offers', '/store/promote'], ['trending-up', 'Promote', '/store/promote?tab=mine'], ['people-circle', 'Leads', '/store/promote?tab=leads'], ['wallet', 'Incentives', '/store/incentives'], ['hand-left', 'Claims', '/store/disputes']]];

/** The retailer's online store: the business at a glance, and everything needed to run it. */
export default function StoreHome() {
  const router = useRouter();
  const q = useGet<any>('/store/dashboard');
  const d = q.data;
  const stat = (icon: keyof typeof Ionicons.glyphMap, label: string, value: string | number) => (
    <Card style={{ flex: 1, minWidth: 140, gap: 6 }}>
      <View style={{ width: 36, height: 36, borderRadius: 12, backgroundColor: colors.primary + '12', alignItems: 'center', justifyContent: 'center' }}><Ionicons name={icon} size={19} color={colors.primary} /></View>
      <Text style={{ color: colors.text, fontSize: 22, fontWeight: '800', letterSpacing: -0.3 }} numberOfLines={1} adjustsFontSizeToFit>{value}</Text>
      <Muted>{label}</Muted>
    </Card>
  );
  return (
    <Screen onRefresh={q.refetch} refreshing={q.isRefetching}>
      <OccasionReminder />
      <H1>My online store</H1>
      {q.isLoading ? <Loading /> : q.error ? <ErrorBox error={q.error} retry={q.refetch} /> : (<>
        {!d.live && (
          <Card>
            <H2>Your store is not live yet</H2>
            {d.network?.role === 'sub'
              ? <Muted>{`Your store runs on the AAYME plan of ${d.network.parent.name}, and it is not active right now. Ask them to renew it.`}</Muted>
              : <><Muted>Your online store starts once you have an active AAYME subscription. You can set everything up now. Ask your distributor to sell you a plan.</Muted>
                <Button small title="My AAYME plan" onPress={() => router.push('/my-plan')} /></>}
          </Card>
        )}
        <Card style={{ backgroundColor: colors.navy, borderColor: colors.navy }}>
          <Text style={{ color: '#FFFFFFB3', fontSize: 13 }}>Today</Text>
          <Text style={{ color: '#fff', fontSize: 26, fontWeight: '800' }}>{inr(d.today_sales)}</Text>
          <Text style={{ color: '#FFFFFFCC', fontSize: 13 }}>{d.today_orders} {d.today_orders === 1 ? 'order' : 'orders'}</Text>
        </Card>
        {!!d.low_stock && <Notice tone="warn">{`${d.low_stock} products running low on stock`}</Notice>}
        <Section title="Business Overview" />
        <Row style={{ alignItems: 'stretch', flexWrap: 'nowrap' }}>{stat('people', 'Total Customers', d.total_customers)}{stat('bag', 'New Orders', d.new_orders)}</Row>
        <Row style={{ alignItems: 'stretch', flexWrap: 'nowrap' }}>{stat('cash', 'Total Sales', inr(d.total_sales))}{stat('wallet', 'Earnings', inr(d.earnings))}</Row>
        {d.network?.role === 'sub' && (
          <Card onPress={() => router.push('/store/main-retailer')} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: colors.cta + '14', alignItems: 'center', justifyContent: 'center' }}><Ionicons name="ribbon" size={20} color={colors.cta} /></View>
            <View style={{ flex: 1 }}><Text style={{ fontWeight: '700', color: colors.text }}>{`Sub Retailer of ${d.network.parent.name}`}</Text><Muted>Your coins, and their products to recommend</Muted></View>
            <Ionicons name="chevron-forward" size={20} color={colors.muted} />
          </Card>
        )}
        {[...GROUPS, networkGroup(d.network)].map(([title, tiles]) => (
          <View key={title} style={{ gap: 10 }}>
            <Section title={title} />
            <ActionGrid actions={tiles.map(([icon, label, path]) => ({ icon, label, onPress: () => router.push(path as any), badge: label === 'Orders' ? d.new_orders || undefined : undefined }))} />
          </View>
        ))}
        <Muted style={{ textAlign: 'center' }}>{`Store code: ${d.store_code}`}</Muted>
      </>)}
    </Screen>
  );
}
