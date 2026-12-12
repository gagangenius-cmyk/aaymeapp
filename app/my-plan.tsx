import React from 'react';
import { useGet } from '../src/lib/hooks';
import { Body, Card, ErrorBox, H2, inr, Loading, Muted, Row, Chip, Screen } from '../src/ui/kit';
import { day } from '../src/ui/OrderBits';

/** A retailer's own AAYME subscription: which plan is running, when it ends, and the plans they have had. */
export default function MyPlan() {
  const q = useGet<any>('/retailer/subscription');
  const d = q.data;
  return (
    <Screen onRefresh={q.refetch} refreshing={q.isRefetching}>
      {q.isLoading ? <Loading /> : q.error ? <ErrorBox error={q.error} retry={q.refetch} /> : (<>
        {!d.active && d.main_retailer ? (
          <Card>
            <Row style={{ justifyContent: 'space-between' }}><H2>{`On the plan of ${d.main_retailer.name}`}</H2><Chip label={d.main_retailer.plan_active ? 'Active' : 'Not active'} tone={d.main_retailer.plan_active ? 'ok' : 'warn'} /></Row>
            {d.main_retailer.plan_active
              ? <Muted>{`Your shop is a Sub Retailer and runs free on your Main Retailer's AAYME plan, which runs until ${day(d.main_retailer.ends_at)}.`}</Muted>
              : <Muted>{`Your shop runs on the AAYME plan of ${d.main_retailer.name}, and it is not active right now. Ask them to renew it.`}</Muted>}
          </Card>
        ) : (
        <Card>
          <Row style={{ justifyContent: 'space-between' }}><H2>{d.active ? d.current.plan_name : 'No active plan'}</H2><Chip label={d.active ? 'Active' : 'Not active'} tone={d.active ? 'ok' : 'warn'} /></Row>
          {d.active ? <Muted>Ends {day(d.current.ends_at)} · {d.current.days_left} {d.current.days_left === 1 ? 'day' : 'days'} left</Muted>
            : <Muted>Ask your AAYME distributor to sell you a subscription. Once the payment is confirmed your online store starts.</Muted>}
        </Card>
        )}
        <H2>My plans</H2>
        {d.history.length ? d.history.map((h: any) => (
          <Card key={h.id}>
            <Row style={{ justifyContent: 'space-between' }}><Body style={{ fontWeight: '700' }}>{h.plan_name}</Body><Body>{inr(h.price)}</Body></Row>
            <Muted>{day(h.starts_at)} to {day(h.ends_at)}{h.status === 'cancelled' ? ' · cancelled' : ''}</Muted>
          </Card>
        )) : <Muted>No plans yet.</Muted>}
      </>)}
    </Screen>
  );
}
