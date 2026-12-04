import React, { useState } from 'react';
import { Linking } from 'react-native';
import { fieldErrors, useGet, useSend } from '../../src/lib/hooks';
import { Body, Button, Card, Chip, Empty, ErrorBox, Field, H1, H2, inr, Loading, Muted, Row, Screen, Stat } from '../../src/ui/kit';

const STATUS: Record<string, [string, 'ok' | 'warn' | 'danger' | undefined]> = {
  pending: ['Pending', 'warn'], available: ['Available', 'ok'], withdrawn: ['Withdrawn', undefined], reversed: ['Reversed', 'danger'], forfeited: ['Not earned (plan inactive)', 'danger'],
};
const when = (d: string) => new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });

/**
 * AAYME Network Income. Customers I brought to AAYME can shop at any store; when they buy from another store I earn a share.
 * When another store's customer buys from me, I owe a commission to AAYME (paid by UPI).
 */
export default function StoreNetwork() {
  const [tab, setTab] = useState<'earn' | 'owe'>('earn');
  const s = useGet<any>('/store/network/summary');
  const earn = useGet<any>('/store/network/earnings', undefined, tab === 'earn');
  const owe = useGet<any>('/store/network/charges', undefined, tab === 'owe');
  const payouts = useGet<any>('/store/network/payouts', undefined, tab === 'earn');
  const [upi, setUpi] = useState('');
  const [pay, setPay] = useState({ amount: '', utr: '' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const inv = ['/store/network/summary', '/store/network/earnings', '/store/network/charges', '/store/network/payouts'];
  const withdraw = useSend<{ upi_id: string }>('/store/network/payouts', { invalidate: inv, success: 'Withdrawal requested' });
  const paid = useSend<{ amount: string; utr: string }>('/store/network/dues/payments', { invalidate: inv, success: 'Sent for checking', onDone: () => setPay({ amount: '', utr: '' }) });

  if (s.isLoading) return <Loading />;
  if (s.error) return <ErrorBox error={s.error} retry={s.refetch} />;
  const d = s.data; const e = d.earnings;
  return (
    <Screen onRefresh={() => { s.refetch(); earn.refetch(); owe.refetch(); }} refreshing={s.isRefetching}>
      <H1>Customer Network</H1>
      {!d.enabled && <Card><Muted>Network commission is switched off by AAYME right now.</Muted></Card>}
      <Muted>
        Customers you bring to AAYME can shop at any store. When they buy from another store you earn {d.rates.owner_pct}% of the order value.
        When another store's customer buys from you, you pay {d.rates.total_pct}% to AAYME. Your own customers buying from you: no commission.
      </Muted>
      <Row style={{ alignItems: 'stretch' }}><Stat label="My customers" value={d.my_customers} /><Stat label="Cross-store orders" value={e.cross_store_orders} /></Row>
      <Row style={{ alignItems: 'stretch' }}><Stat label="This month" value={inr(e.this_month)} tone="ok" /><Stat label="Can withdraw" value={inr(e.withdrawable)} tone="ok" /></Row>

      <Row>
        <Chip label="I earn" active={tab === 'earn'} onPress={() => setTab('earn')} />
        <Chip label={`I owe${Number(d.dues.outstanding) > 0 ? ` · ${inr(d.dues.outstanding)}` : ''}`} active={tab === 'owe'} tone={Number(d.dues.outstanding) > 0 ? 'warn' : undefined} onPress={() => setTab('owe')} />
      </Row>

      {tab === 'earn' ? (<>
        <Card>
          <H2>My earnings</H2>
          <Row style={{ justifyContent: 'space-between' }}><Muted>Pending</Muted><Body>{inr(e.pending)}</Body></Row>
          <Row style={{ justifyContent: 'space-between' }}><Muted>Available</Muted><Body>{inr(e.available)}</Body></Row>
          {Number(e.to_recover) > 0 && <Row style={{ justifyContent: 'space-between' }}><Muted>Taken back (refunds after payout)</Muted><Body>−{inr(e.to_recover)}</Body></Row>}
          {Number(e.in_payout) > 0 && <Row style={{ justifyContent: 'space-between' }}><Muted>Being sent to you</Muted><Body>{inr(e.in_payout)}</Body></Row>}
          <Row style={{ justifyContent: 'space-between' }}><Muted>Withdrawn</Muted><Body>{inr(e.withdrawn)}</Body></Row>
          <Row style={{ justifyContent: 'space-between' }}><Muted>Reversed (cancelled or refunded)</Muted><Body>{inr(e.reversed)}</Body></Row>
          <Muted>An earning becomes available {d.rates.hold_days} days after delivery, once the selling store has paid its commission. Minimum withdrawal {inr(d.rates.min_payout)}.</Muted>
          <Field label="Your UPI id" value={upi} onChangeText={setUpi} placeholder="name@bank" autoCapitalize="none" error={errors.upi_id} />
          <Button title={`Withdraw ${inr(e.withdrawable)}`} loading={withdraw.isPending} disabled={Number(e.withdrawable) < Number(d.rates.min_payout) || !upi.includes('@')}
            onPress={() => { setErrors({}); withdraw.mutate({ upi_id: upi.trim() }, { onError: (x) => setErrors(fieldErrors(x)) }); }} />
        </Card>
        {payouts.data?.payouts?.length > 0 && <H2>Withdrawals</H2>}
        {payouts.data?.payouts?.map((p: any) => (
          <Card key={p.id}>
            <Row style={{ justifyContent: 'space-between' }}><Body style={{ fontWeight: '700' }}>{inr(p.amount)} → {p.upi_id}</Body><Chip label={p.status} tone={p.status === 'paid' ? 'ok' : p.status === 'rejected' ? 'danger' : 'warn'} /></Row>
            <Muted>{when(p.created_at)}{p.reference ? ` · Ref ${p.reference}` : ''}{p.reject_reason ? ` · ${p.reject_reason}` : ''}</Muted>
          </Card>
        ))}
        <H2>Recent earnings</H2>
        {earn.isLoading ? <Loading /> : earn.error ? <ErrorBox error={earn.error} retry={earn.refetch} /> : !earn.data.earnings.length ? <Empty text="No earnings yet. Share your store QR so more customers join through you." /> :
          earn.data.earnings.map((r: any) => (
            <Card key={r.id}>
              <Row style={{ justifyContent: 'space-between' }}><Body style={{ fontWeight: '700', flex: 1 }}>{r.customer_name} at {r.seller_store}</Body><Body style={{ fontWeight: '700', color: '#15803D' }}>+{inr(r.owner_share)}</Body></Row>
              <Row style={{ justifyContent: 'space-between' }}><Muted>Order #{r.order_id} · {when(r.created_at)} · on {inr(r.base)}</Muted><Chip label={STATUS[r.status]?.[0] ?? r.status} tone={STATUS[r.status]?.[1]} /></Row>
            </Card>
          ))}
      </>) : (<>
        <Card>
          <H2>Commission I owe AAYME</H2>
          <Row style={{ justifyContent: 'space-between' }}><Muted>Charged so far</Muted><Body>{inr(d.dues.owed)}</Body></Row>
          <Row style={{ justifyContent: 'space-between' }}><Muted>Paid</Muted><Body>{inr(d.dues.paid)}</Body></Row>
          {Number(d.dues.checking) > 0 && <Row style={{ justifyContent: 'space-between' }}><Muted>Being checked</Muted><Body>{inr(d.dues.checking)}</Body></Row>}
          {Number(d.dues.credit) > 0 && <Row style={{ justifyContent: 'space-between' }}><Muted>Credit (after refunds)</Muted><Body>{inr(d.dues.credit)}</Body></Row>}
          <Row style={{ justifyContent: 'space-between' }}><Body style={{ fontWeight: '700' }}>To pay</Body><Body style={{ fontWeight: '700' }}>{inr(d.dues.outstanding)}</Body></Row>
          {Number(d.dues.outstanding) > 0 && d.pay_to && (<>
            <Muted>Pay to {d.pay_to.payee} · {d.pay_to.upi_id}, then enter the UTR below.</Muted>
            {!!d.pay_to.upi_link && <Button small title="Pay by UPI app" onPress={() => Linking.openURL(d.pay_to.upi_link)} />}
            <Row>
              <Field label="Amount (₹)" value={pay.amount} onChangeText={(v) => setPay({ ...pay, amount: v })} keyboardType="decimal-pad" style={{ minWidth: 110 }} error={errors.amount} />
              <Field label="UTR" value={pay.utr} onChangeText={(v) => setPay({ ...pay, utr: v })} autoCapitalize="characters" style={{ minWidth: 160 }} error={errors.utr} />
            </Row>
            <Button small title="I have paid" loading={paid.isPending} disabled={!pay.amount || pay.utr.trim().length < 6}
              onPress={() => { setErrors({}); paid.mutate({ amount: pay.amount.trim(), utr: pay.utr.trim() }, { onError: (x) => setErrors(fieldErrors(x)) }); }} />
          </>)}
        </Card>
        {owe.isLoading ? <Loading /> : owe.error ? <ErrorBox error={owe.error} retry={owe.refetch} /> : (<>
          {owe.data.dues_payments.map((p: any) => (
            <Card key={`p${p.id}`}>
              <Row style={{ justifyContent: 'space-between' }}><Body>Paid {inr(p.amount)} · UTR {p.utr}</Body><Chip label={p.status} tone={p.status === 'confirmed' ? 'ok' : p.status === 'rejected' ? 'danger' : 'warn'} /></Row>
              {!!p.reject_reason && <Muted>{p.reject_reason}</Muted>}
            </Card>
          ))}
          {!owe.data.charges.length ? <Empty text="No commission charged. It applies only when another store's customer buys from you." /> :
            owe.data.charges.map((r: any) => (
              <Card key={r.id}>
                <Row style={{ justifyContent: 'space-between' }}><Body style={{ fontWeight: '700', flex: 1 }}>Order #{r.order_id} · customer of {r.owner_store}</Body><Body style={{ fontWeight: '700' }}>{inr(r.total)}</Body></Row>
                <Muted>{when(r.created_at)} · on {inr(r.base)} (without GST and delivery)</Muted>
              </Card>
            ))}
        </>)}
      </>)}
    </Screen>
  );
}
