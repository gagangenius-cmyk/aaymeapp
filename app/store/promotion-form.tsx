import React, { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { api } from '../../src/lib/api';
import { fieldErrors, useGet, useSend } from '../../src/lib/hooks';
import { goBack } from '../../src/lib/nav';
import { colors } from '../../src/lib/theme';
import { Select } from '../../src/ui/Select';
import { Button, Card, Chip, ErrorBox, Field, H2, Loading, Muted, Notice, Row, Screen, Tabs, Toggle } from '../../src/ui/kit';

const METHODS = [['same', 'My pincode'], ['selected', 'Pick pincodes'], ['nearby', 'Nearby'], ['district', 'My district'], ['state', 'My state']] as const;
const SHOP_TYPES = ['Mobile & Tech', 'Grocery', 'Medical', 'Hardware', 'Home Essentials', 'Personal Care', 'Clothing', 'Stationery', 'Beverages', 'Dairy', 'Snacks & Fast Food'];
const daysLeft = (iso: string) => Math.max(1, Math.ceil((new Date(iso).getTime() - Date.now()) / 86400_000));

/** Promote one of my products to other shops: price, what partners earn, the rules, and which shops see it. */
export default function PromotionForm() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const router = useRouter();
  const products = useGet<any>('/store/products', { status: 'active' });
  const existing = useGet<any>(`/store/promotions/${id}`, undefined, !!id);
  const [f, setF] = useState<Record<string, string>>({ valid_days: '30', lead_incentive: '', sale_incentive: '' });
  const [productId, setProductId] = useState<number | null>(null);
  const [lead, setLead] = useState(true);
  const [direct, setDirect] = useState(true);
  const [leadDays, setLeadDays] = useState('15');
  const [method, setMethod] = useState<string>('same');
  const [pins, setPins] = useState<string[]>([]);
  const [pin, setPin] = useState('');
  const [cats, setCats] = useState<string[]>([]);
  const [estimate, setEstimate] = useState<{ count: number; text?: string } | null>(null);
  const [estimating, setEstimating] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState<string | null>(null);
  const set = (k: string) => (v: string) => setF((s) => ({ ...s, [k]: v }));

  useEffect(() => {
    const p = existing.data; if (!p) return;
    const t = p.terms;
    setProductId(p.store_product_id ?? null);
    setF({ title: p.title, price: String(t.price), mrp: t.mrp == null ? '' : String(t.mrp), description: t.description ?? '', lead_incentive: t.lead_incentive ? String(t.lead_incentive) : '', sale_incentive: t.sale_incentive ? String(t.sale_incentive) : '',
      customer_offer: t.customer_offer ?? '', stock_units: t.stock_units == null ? '' : String(t.stock_units), warranty: t.warranty ?? '', return_policy: t.return_policy ?? '', valid_days: String(daysLeft(t.valid_until)), radius_km: p.target.radius_km ? String(p.target.radius_km) : '' });
    setLead(t.allow_lead); setDirect(t.allow_direct); setLeadDays(String(t.lead_valid_days));
    setMethod(p.target.method); setPins(p.target.pincodes ?? []); setCats(p.target.categories ?? []);
  }, [existing.data]);

  const choose = (pid: number | null) => {
    setProductId(pid);
    const p = (products.data?.products ?? []).find((x: any) => x.id === pid);
    if (p) setF((s) => ({ ...s, title: p.name, price: String(p.price), mrp: p.mrp ? String(p.mrp) : '', description: s.description || (p.description ?? '') }));
  };
  const target = () => ({ target_method: method, pincodes: method === 'selected' ? pins : [], radius_km: method === 'nearby' ? Number(f.radius_km || 0) || null : null, categories: cats });
  async function check() {
    setEstimating(true); setEstimate(null);
    try { const r = await api<any>('/store/promotions/estimate', { body: target() }); setEstimate({ count: r.count, text: r.target.district ? `${r.target.district}, ${r.target.state}` : undefined }); }
    catch (e: any) { setEstimate(null); setMsg(e.message); } finally { setEstimating(false); }
  }
  useEffect(() => { setEstimate(null); }, [method, pins, cats, f.radius_km]);

  const save = useSend<any>(id ? `/store/promotions/${id}` : '/store/promotions', {
    method: id ? 'PUT' : 'POST', invalidate: ['/store/promotions/mine', `/store/promotions/${id}`], silent: true,
    onDone: (r) => { if (id) goBack(router); else router.replace({ pathname: '/store/promotion', params: { id: String(r.id), reached: String(r.reached) } }); },
  });
  const body = () => ({
    ...(productId ? { store_product_id: productId } : {}), title: f.title?.trim(), price: f.price, mrp: f.mrp?.trim() || null, description: f.description?.trim() || null,
    allow_lead: lead, allow_direct: direct, lead_incentive: lead ? f.lead_incentive : null, sale_incentive: direct ? f.sale_incentive : null,
    customer_offer: f.customer_offer?.trim() || null, stock_units: f.stock_units ? Number(f.stock_units) : null, warranty: f.warranty?.trim() || null, return_policy: f.return_policy?.trim() || null,
    lead_valid_days: Number(leadDays), valid_days: Number(f.valid_days || 30), delivery_by: 'owner', ...target(),
  });
  const addPin = () => { const p = pin.trim(); if (/^\d{6}$/.test(p) && !pins.includes(p)) setPins([...pins, p]); setPin(''); };
  const ready = (f.title ?? '').trim().length >= 2 && !!f.price && (lead || direct) && (!lead || !!f.lead_incentive) && (!direct || !!f.sale_incentive) && (method !== 'selected' || pins.length > 0);

  if (id && existing.isLoading) return <Screen><Loading /></Screen>;
  if (existing.error) return <Screen><ErrorBox error={existing.error} retry={existing.refetch} /></Screen>;
  const options = (products.data?.products ?? []).map((p: any) => ({ value: p.id, label: `${p.name} · ₹${p.price}` }));
  return (
    <Screen>
      <Card style={{ gap: 10 }}>
        <H2>What are you promoting?</H2>
        <Select label="Product from my store" value={productId} options={options} placeholder="Choose a product (or type a name below)" clearLabel="No product" onChange={(v) => choose(v ? Number(v) : null)} />
        <Field label="Offer name" value={f.title ?? ''} onChangeText={set('title')} error={errors.title} />
        <Row>
          <Field label="Customer price (₹)" value={f.price ?? ''} onChangeText={set('price')} keyboardType="decimal-pad" style={{ minWidth: 130 }} error={errors.price} />
          <Field label="M.R.P. (₹)" value={f.mrp ?? ''} onChangeText={set('mrp')} keyboardType="decimal-pad" style={{ minWidth: 110 }} error={errors.mrp} />
        </Row>
        <Field label="Description (optional)" value={f.description ?? ''} onChangeText={set('description')} multiline style={{ minHeight: 60 }} />
        <Field label="Customer offer (optional)" value={f.customer_offer ?? ''} onChangeText={set('customer_offer')} placeholder="For example free cover, or ₹500 off" />
      </Card>

      <Card style={{ gap: 10 }}>
        <H2>What partners earn</H2>
        <Toggle label="Lead generation" help="The partner sends you the customer's name and number. You call and make the sale." value={lead} onChange={setLead} />
        {lead && <Field label="Per lead that buys (₹)" value={f.lead_incentive ?? ''} onChangeText={set('lead_incentive')} keyboardType="decimal-pad" error={errors.lead_incentive} />}
        <Toggle label="Direct selling" help="The partner shows the product and takes the order. You deliver." value={direct} onChange={setDirect} />
        {direct && <Field label="Per direct sale (₹)" value={f.sale_incentive ?? ''} onChangeText={set('sale_incentive')} keyboardType="decimal-pad" error={errors.sale_incentive} />}
        <Muted>You pay only when the customer buys. Once a shop joins, it keeps the incentive it accepted: a change becomes a new version that it must accept.</Muted>
      </Card>

      <Card style={{ gap: 10 }}>
        <H2>Rules</H2>
        <Row>
          <Field label="Stock (units, optional)" value={f.stock_units ?? ''} onChangeText={(v) => set('stock_units')(v.replace(/\D/g, ''))} keyboardType="number-pad" style={{ minWidth: 130 }} />
          <Field label="Offer runs for (days)" value={f.valid_days ?? ''} onChangeText={(v) => set('valid_days')(v.replace(/\D/g, ''))} keyboardType="number-pad" style={{ minWidth: 130 }} error={errors.valid_days} />
        </Row>
        <Field label="Warranty (optional)" value={f.warranty ?? ''} onChangeText={set('warranty')} placeholder="For example 1 year manufacturer warranty" />
        <Field label="Return policy (optional)" value={f.return_policy ?? ''} onChangeText={set('return_policy')} placeholder="For example 7-day replacement" />
        <Muted>A lead stays with the partner who brought it for</Muted>
        <Tabs options={[['7', '7 days'], ['15', '15 days'], ['30', '30 days']]} value={leadDays} onChange={setLeadDays} />
        <Muted>Delivery: by you, the seller.</Muted>
      </Card>

      <Card style={{ gap: 10 }}>
        <H2>Which shops see it</H2>
        <Tabs options={METHODS} value={method} onChange={setMethod} />
        {method === 'selected' && (
          <>
            <Row style={{ alignItems: 'flex-end', flexWrap: 'nowrap' }}>
              <View style={{ flex: 1 }}><Field label="Add a pincode" value={pin} onChangeText={(v) => setPin(v.replace(/\D/g, ''))} keyboardType="number-pad" maxLength={6} onSubmitEditing={addPin} /></View>
              <Button small title="Add" disabled={pin.length !== 6} onPress={addPin} />
            </Row>
            <Row>{pins.map((p) => (
              <Pressable key={p} onPress={() => setPins(pins.filter((x) => x !== p))} accessibilityLabel={`Remove ${p}`} style={{ flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 16, backgroundColor: colors.primary + '14' }}>
                <Muted style={{ color: colors.primary, fontWeight: '700' }}>{p}</Muted><Ionicons name="close" size={14} color={colors.primary} />
              </Pressable>
            ))}</Row>
          </>
        )}
        {method === 'nearby' && <Field label="Within (km)" value={f.radius_km ?? ''} onChangeText={(v) => set('radius_km')(v.replace(/\D/g, ''))} keyboardType="number-pad" placeholder="For example 5" error={errors.radius_km} />}
        {method === 'nearby' && <Muted>Uses your shop location from Store settings.</Muted>}
        <Muted>Only shops that sell (leave empty for every shop):</Muted>
        <Row>{SHOP_TYPES.map((c) => <Chip key={c} label={c} active={cats.includes(c)} onPress={() => setCats(cats.includes(c) ? cats.filter((x) => x !== c) : [...cats, c])} />)}</Row>
        <Button small variant="ghost" title="How many shops will see it?" loading={estimating} disabled={method === 'selected' && !pins.length} onPress={check} />
        {estimate && <Notice tone="info">{`About ${estimate.count} ${estimate.count === 1 ? 'shop' : 'shops'}${estimate.text ? ` in ${estimate.text}` : ''} on AAYME can see this.`}</Notice>}
      </Card>

      {!!msg && <Notice>{msg}</Notice>}
      <Button title={id ? 'Save changes' : 'Publish offer'} loading={save.isPending} disabled={!ready}
        onPress={() => { setErrors({}); setMsg(null); save.mutate(body(), { onError: (e: any) => { setErrors(fieldErrors(e)); setMsg(e.message); } }); }} />
    </Screen>
  );
}
