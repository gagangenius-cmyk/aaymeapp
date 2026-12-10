import React, { useState } from 'react';
import { useRouter } from 'expo-router';
import { useGet, useSend } from '../../src/lib/hooks';
import { Bills } from '../../src/ui/Bills';
import { PromptModal, usePrompt } from '../../src/ui/PromptModal';
import { Button, Card, Chip, Empty, ErrorBox, H1, H2, inr, Loading, Screen, Tabs } from '../../src/ui/kit';
import { when } from '../../src/ui/OrderBits';
import { BalanceCard, LedgerRow } from '../../src/ui/Ledger';

/** Account ledger with each distributor: what is owed and every invoice / payment entry. */
export default function Khata() {
  const router = useRouter();
  const prompt = usePrompt();
  const dispute = useSend<{ id: number; reason: string }>((b) => `/ledger/transaction/${b.id}/dispute`, { invalidate: ['/ledger/statement'] });
  const list = useGet<any>('/retailer/distributors');
  const [sel, setSel] = useState<number | null>(null);
  const id = sel ?? list.data?.distributors?.[0]?.id;
  const st = useGet<any>('/ledger/statement', { distributor_id: id, limit: 50 }, !!id);
  return (
    <Screen onRefresh={() => { list.refetch(); st.refetch(); }} refreshing={st.isRefetching}>
      <H1>Khata</H1>
      {list.isLoading ? <Loading /> : list.error ? <ErrorBox error={list.error} retry={list.refetch} /> : !list.data.distributors.length ? <Empty text="No account with any distributor yet" /> : (<>
        {list.data.distributors.length > 1 && <Tabs options={list.data.distributors.map((d: any) => [d.id, `${d.business_name} · ${inr(d.balance_due)}`])} value={id} onChange={setSel} />}
        {st.data && (
          <BalanceCard due={st.data.balance_due}>
            {Number(st.data.balance_due) > 0 && <Button title="Pay now" onPress={() => router.push({ pathname: '/pay', params: { distributor_id: String(id), due: String(st.data.balance_due) } })} />}
          </BalanceCard>
        )}
        {!!id && <Bills query={{ distributor_id: id }} />}
        <H2>All entries</H2>
        {!!st.data?.transactions.length && (
          <Card style={{ gap: 0, paddingVertical: 4 }}>
            {st.data.transactions.map((t: any, i: number) => (
              <LedgerRow key={t.id} t={t} first={!i} meta={`${when(t.created_at)}${t.order_id ? ` · order #${t.order_id}` : ''}`}
                footer={t.dispute ? <Chip label={`Dispute ${t.dispute.status}`} tone="warn" /> : <Button small variant="ghost" title="Dispute" onPress={() => prompt.ask({ title: 'Dispute this entry', label: 'What is wrong?', minLength: 3, onSubmit: (reason) => dispute.mutate({ id: t.id, reason }) })} />} />
            ))}
          </Card>
        )}
      </>)}
      <PromptModal {...prompt.props} />
    </Screen>
  );
}
