import React, { useState } from 'react';
import { useLocalSearchParams } from 'expo-router';
import { fieldErrors, useGet, useSend } from '../../src/lib/hooks';
import { Body, Button, Card, Chip, Empty, ErrorBox, Field, H2, Loading, Muted, Row, Screen } from '../../src/ui/kit';
import { when } from '../../src/ui/OrderBits';

type Kind = 'lead' | 'incentive' | 'order' | 'coin' | 'other';
const KINDS: [Kind, string][] = [['lead', 'Lead'], ['order', 'Order'], ['incentive', 'Incentive'], ['coin', 'Coins'], ['other', 'Other']];
const REF: Record<Kind, string> = { lead: 'Lead number', order: 'Order number', incentive: 'Incentive number', coin: 'Coin entry number', other: '' };

/** Claims to AAYME about a lead, a sale or a reward with another shop, and what AAYME decided. */
export default function StoreDisputes() {
  const params = useLocalSearchParams<{ kind?: string; ref?: string }>();
  const startKind = (KINDS.find(([k]) => k === params.kind)?.[0] ?? 'lead') as Kind;
  const q = useGet<any>('/store/disputes');
  const [kind, setKind] = useState<Kind>(startKind);
  const [ref, setRef] = useState(params.ref ?? '');
  const [message, setMessage] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const send = useSend<any>('/store/disputes', { invalidate: ['/store/disputes'], success: 'Sent to AAYME', onDone: () => { setMessage(''); setRef(''); } });
  const submit = () => {
    setErrors({});
    send.mutate({ kind, ref_id: kind === 'other' ? null : Number(ref.replace(/\D/g, '')) || null, message: message.trim() }, { onError: (e) => setErrors(fieldErrors(e)) });
  };
  return (
    <Screen onRefresh={q.refetch} refreshing={q.isRefetching}>
      <Card>
        <H2>Report a problem</H2>
        <Muted>For example: a lead you brought was sold but marked not sold, an incentive or coins look wrong, or an order was not counted. AAYME checks the records and decides.</Muted>
        <Row>{KINDS.map(([k, l]) => <Chip key={k} label={l} active={kind === k} onPress={() => setKind(k)} />)}</Row>
        {kind !== 'other' && <Field label={REF[kind]} value={ref} onChangeText={setRef} keyboardType="number-pad" error={errors.ref_id} />}
        <Field label="What went wrong" value={message} onChangeText={setMessage} multiline error={errors.message} />
        <Button title="Send to AAYME" loading={send.isPending} disabled={message.trim().length < 10 || (kind !== 'other' && !ref.trim())} onPress={submit} />
      </Card>
      <H2>My claims</H2>
      {q.isLoading ? <Loading /> : q.error ? <ErrorBox error={q.error} retry={q.refetch} /> : !q.data.disputes.length ? <Empty text="No claims" /> : q.data.disputes.map((d: any) => (
        <Card key={d.id}>
          <Row style={{ justifyContent: 'space-between' }}>
            <Body style={{ fontWeight: '700', flex: 1 }}>{`${KINDS.find(([k]) => k === d.kind)?.[1] ?? d.kind}${d.ref_id ? ` #${d.ref_id}` : ''}${d.mine ? '' : ` · raised by ${d.raised_shop ?? 'a shop'}`}`}</Body>
            <Chip label={d.status === 'open' ? 'Being checked' : d.status === 'resolved' ? 'Resolved' : 'Closed'} tone={d.status === 'open' ? 'warn' : d.status === 'resolved' ? 'ok' : undefined} />
          </Row>
          <Body>{d.message}</Body>
          <Muted>{when(d.created_at)}</Muted>
          {!!d.resolution && <Muted>{`AAYME: ${d.resolution}`}</Muted>}
        </Card>
      ))}
    </Screen>
  );
}
