import React, { useState } from 'react';
import { Linking } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { fieldErrors, useGet, useSend } from '../../src/lib/hooks';
import { Alert } from '../../src/ui/alert';
import { Body, Button, Card, Chip, Empty, ErrorBox, Field, H2, inr, Loading, Muted, Row, Screen, Stat } from '../../src/ui/kit';

const STATUS: Record<string, [string, 'ok' | 'warn' | 'danger' | undefined]> = {
  pending: ['Pending', 'warn'], available: ['Available', 'ok'], in_payout: ['Being sent', 'warn'], reversed: ['Reversed', 'danger'],
};
const ORDER: Record<string, string> = { placed: 'Order placed', accepted: 'Accepted', out_for_delivery: 'On the way', delivered: 'Delivered, waiting for payment' };
const when = (d: string) => new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
const line = (label: string, value: string, strong = false) => (
  <Row style={{ justifyContent: 'space-between' }}>{strong ? <Body style={{ fontWeight: '700' }}>{label}</Body> : <Muted>{label}</Muted>}<Body style={strong ? { fontWeight: '700' } : undefined}>{value}</Body></Row>
);

/**
 * Partner incentives. "I earn": what partner shops' leads and app orders earned me, and taking it out (UPI or app credit).
 * "I owe": incentives due to partners on my own promotions, paid to AAYME by UPI.
 */
export default function StoreIncentives() {
  const params = useLocalSearchParams<{ tab?: string }>();
  const router = useRouter();
  const [tab, setTab] = useState<'earn' | 'owe'>(params.tab === 'owe' ? 'owe' : 'earn');
  const s = useGet<any>('/store/incentives/summary');
  const earn = useGet<any>('/store/incentives/earnings', undefined, tab === 'earn');
  const payouts = useGet<any>('/store/incentives/payouts', undefined, tab === 'earn');
  const owe = useGet<any>('/store/incentives/charges', undefined, tab === 'owe');
  const [upi, setUpi] = useState('');
  const [pay, setPay] = useState({ amount: '', utr: '' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const inv = ['/store/incentives/summary', '/store/incentives/earnings', '/store/incentives/charges', '/store/incentives/payouts'];
  const takeOut = useSend<any>('/store/incentives/payouts', { invalidate: inv, success: 'Done' });
  const paid = useSend<{ amount: string; utr: string }>('/store/incentives/dues/payments', { invalidate: inv, success: 'Sent for checking', onDone: () => setPay({ amount: '', utr: '' }) });

  if (s.isLoading) return <Loading />;
  if (s.error) return <ErrorBox error={s.error} retry={s.refetch} />;
  const d = s.data; const w = d.wallet; const dues = d.dues;
  const owes = Number(dues.outstanding) > 0;
  const payFromWallet = () => Alert.alert('Pay my dues from wallet', `${inr(w.withdrawable)} from your incentive wallet goes to the incentives you owe on your own offers. Anything above what you owe stays as credit for future incentives.`, [
    { text: 'Cancel', style: 'cancel' },
    { text: 'Pay from wallet', onPress: () => takeOut.mutate({ kind: 'app_credit' }) },
  ]);

  return (
    <Screen onRefresh={() => { s.refetch(); earn.refetch(); owe.refetch(); payouts.refetch(); }} refreshing={s.isRefetching}>
      <Muted>When you bring a customer to another shop's offer (a lead, or an app order with your code), you earn the incentive you agreed to. When partner shops sell your offers, you pay their incentive to AAYME.</Muted>
      <Button small variant="ghost" title="Report a problem / my claims" onPress={() => router.push('/store/disputes')} />
      <Row style={{ alignItems: 'stretch' }}><Stat label="This month" value={inr(w.this_month)} tone="ok" /><Stat label="Can withdraw" value={inr(w.withdrawable)} tone="ok" /></Row>

      <Row>
        <Chip label="I earn" active={tab === 'earn'} onPress={() => setTab('earn')} />
        <Chip label={`I owe${owes ? ` · ${inr(dues.outstanding)}` : ''}`} active={tab === 'owe'} tone={owes ? 'warn' : undefined} onPress={() => setTab('owe')} />
      </Row>

      {tab === 'earn' ? (<>
        <Card>
          <H2>Incentive wallet</H2>
          {line('Pending', inr(w.pending))}
          {line('Available', inr(w.available))}
          {Number(w.held) > 0 && line('On hold by AAYME (being checked)', inr(w.held))}
          {Number(w.to_recover) > 0 && line('Taken back (refunds after payout)', `−${inr(w.to_recover)}`)}
          {Number(w.in_payout) > 0 && line('Being sent to you', inr(w.in_payout))}
          {line('Withdrawn to UPI', inr(w.withdrawn))}
          {Number(w.credited) > 0 && line('Used for my dues', inr(w.credited))}
          {line('Reversed (refunds or cancelled)', inr(w.reversed))}
          <Muted>{`An incentive becomes available ${d.settings.hold_days} days after the sale, once the shop that owes it has paid AAYME. Minimum UPI withdrawal ${inr(d.settings.min_payout)}.`}</Muted>
          <Field label="Your UPI id" value={upi} onChangeText={setUpi} placeholder="name@bank" autoCapitalize="none" error={errors.upi_id} />
          <Button title={`Withdraw ${inr(w.withdrawable)}`} loading={takeOut.isPending} disabled={Number(w.withdrawable) < Number(d.settings.min_payout) || !upi.includes('@')}
            onPress={() => { setErrors({}); takeOut.mutate({ kind: 'upi', upi_id: upi.trim() }, { onError: (x) => setErrors(fieldErrors(x)) }); }} />
          {owes && Number(w.withdrawable) > 0 && <Button variant="ghost" title="Pay my dues from wallet" loading={takeOut.isPending} onPress={payFromWallet} />}
        </Card>

        {earn.data?.open_orders?.length > 0 && <H2>App orders on the way</H2>}
        {earn.data?.open_orders?.map((o: any) => (
          <Card key={`o${o.order_id}`}>
            <Row style={{ justifyContent: 'space-between' }}><Body style={{ fontWeight: '700', flex: 1 }}>{`${o.customer} · ${o.promotion}`}</Body><Body style={{ fontWeight: '700' }}>{inr(o.incentive)}</Body></Row>
            <Muted>{`Order #${o.order_id} at ${o.owner_shop} · ${ORDER[o.order_status] ?? o.order_status}`}</Muted>
          </Card>
        ))}

        {payouts.data?.payouts?.length > 0 && <H2>Withdrawals</H2>}
        {payouts.data?.payouts?.map((p: any) => (
          <Card key={`p${p.id}`}>
            <Row style={{ justifyContent: 'space-between' }}>
              <Body style={{ fontWeight: '700' }}>{p.kind === 'upi' ? `${inr(p.amount)} → ${p.upi_id}` : `${inr(p.amount)} → my dues`}</Body>
              <Chip label={p.status} tone={p.status === 'paid' ? 'ok' : p.status === 'rejected' ? 'danger' : 'warn'} />
            </Row>
            <Muted>{`${when(p.created_at)}${p.reference ? ` · Ref ${p.reference}` : ''}${p.reject_reason ? ` · ${p.reject_reason}` : ''}`}</Muted>
          </Card>
        ))}

        <H2>Earned</H2>
        {earn.isLoading ? <Loading /> : earn.error ? <ErrorBox error={earn.error} retry={earn.refetch} /> : !earn.data.earnings.length ? <Empty text="Nothing earned yet. Join offers from nearby shops and share your code." /> :
          earn.data.earnings.map((r: any) => (
            <Card key={r.id}>
              <Row style={{ justifyContent: 'space-between' }}><Body style={{ fontWeight: '700', flex: 1 }}>{`${r.customer ?? ''} · ${r.promotion ?? ''}`}</Body><Body style={{ fontWeight: '700', color: '#15803D' }}>{`+${inr(r.amount)}`}</Body></Row>
              <Row style={{ justifyContent: 'space-between' }}>
                <Muted>{`${r.source === 'order' ? `App order #${r.order_id}` : 'Lead sold'} · ${r.owner_shop ?? ''} · ${when(r.created_at)}`}</Muted>
                <Chip label={STATUS[r.status]?.[0] ?? r.status} tone={STATUS[r.status]?.[1]} />
              </Row>
              <Button small variant="ghost" title="Report a problem" onPress={() => router.push({ pathname: '/store/disputes', params: { kind: 'incentive', ref: String(r.id) } })} />
            </Card>
          ))}
      </>) : (<>
        <Card>
          <H2>Incentives I owe</H2>
          {line('Due to partners so far', inr(dues.owed))}
          {line('Paid', inr(dues.paid))}
          {Number(dues.checking) > 0 && line('Being checked', inr(dues.checking))}
          {Number(dues.credit) > 0 && line('Credit', inr(dues.credit))}
          {line('To pay', inr(dues.outstanding), true)}
          <Muted>Your partners get their incentive only after you pay. Pay AAYME by UPI and enter the UTR.</Muted>
          {owes && d.pay_to && (<>
            <Muted>{`Pay to ${d.pay_to.payee} · ${d.pay_to.upi_id}`}</Muted>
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
              <Row style={{ justifyContent: 'space-between' }}><Body>{p.method === 'wallet' ? `Paid ${inr(p.amount)} from wallet` : `Paid ${inr(p.amount)} · UTR ${p.utr}`}</Body><Chip label={p.status} tone={p.status === 'confirmed' ? 'ok' : p.status === 'rejected' ? 'danger' : 'warn'} /></Row>
              {!!p.reject_reason && <Muted>{p.reject_reason}</Muted>}
            </Card>
          ))}
          {!owe.data.charges.length ? <Empty text="Nothing owed. It starts when a partner shop sells your offer." /> :
            owe.data.charges.map((r: any) => (
              <Card key={r.id}>
                <Row style={{ justifyContent: 'space-between' }}><Body style={{ fontWeight: '700', flex: 1 }}>{`${r.partner_shop ?? ''} · ${r.promotion ?? ''}`}</Body><Body style={{ fontWeight: '700' }}>{inr(r.amount)}</Body></Row>
                <Muted>{`${r.source === 'order' ? `App order #${r.order_id}` : 'Lead sold'} · ${r.customer ?? ''} · ${when(r.created_at)}${r.status === 'reversed' ? ' · reversed' : ''}`}</Muted>
              </Card>
            ))}
        </>)}
      </>)}
    </Screen>
  );
}
