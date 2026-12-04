import React, { useEffect, useState } from 'react';
import { toast } from '../src/ui/Toast';
import { Alert } from '../src/ui/alert';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useAuth } from '../src/lib/auth';
import { useGet, useSend } from '../src/lib/hooks';
import { CategoryPicker } from '../src/ui/CategoryPicker';
import { Select } from '../src/ui/Select';
import { Body, Button, Card, Chip, ErrorBox, H2, Loading, Muted, Row, Screen } from '../src/ui/kit';

/** One retailer: open their khata, choose which categories they can buy, reset a wrongly pinned shop location. */
export default function RetailerManage() {
  const { retailer_id, name } = useLocalSearchParams<{ retailer_id: string; name?: string }>();
  const { role } = useAuth();
  const router = useRouter();
  const rid = Number(retailer_id);
  const isOwner = role === 'distributor';
  const cats = useGet<any>(`/distributor/retailers/${rid}/categories`, undefined, isOwner);
  const [sel, setSel] = useState<number[]>([]);
  // who looks after this shop: the owner, or one of the team (sales people). Changing it moves the retailer under that person.
  const team = useGet<any>('/distributor/employees', undefined, isOwner);
  const list = useGet<any>('/distributor/retailers', { mine: '0' }, isOwner);
  const current = (list.data?.retailers ?? []).find((r: any) => r.id === rid);
  const members = (team.data?.employees ?? []).filter((e: any) => e.is_active);
  const place = useSend<{ retailer_ids: number[]; employee_id: number | null }>('/distributor/retailers/bulk-manager', { method: 'PUT', invalidate: ['/distributor/retailers', '/distributor/employees'], success: 'Saved' });
  useEffect(() => { if (cats.data) setSel(cats.data.categories.map((c: any) => c.id)); }, [cats.data]);
  const save = useSend<{ category_ids: number[] }>(`/distributor/retailers/${rid}/categories`, { method: 'PUT', invalidate: [`/distributor/retailers/${rid}/categories`, '/distributor/retailers'], onDone: () => toast.success('Saved') });
  const reset = useSend<any>(`/field/retailers/${rid}/location/reset`, { onDone: () => Alert.alert('Location reset', 'The retailer can pin it again from their shop.') });

  return (
    <Screen>
      <Card><H2>{name ?? `Retailer #${rid}`}</H2>
        <Button small title="Open khata" onPress={() => router.push({ pathname: '/retailer-ledger', params: { retailer_id: String(rid), name } })} />
        <Button small variant="ghost" title="Shop & product photos" onPress={() => router.push({ pathname: '/store-photos', params: { retailer_id: String(rid) } })} />
        {isOwner && <Button small variant="ghost" title="Reset shop location" onPress={() => Alert.alert('Reset location?', 'Use this when the pinned location is wrong.', [{ text: 'Cancel', style: 'cancel' }, { text: 'Reset', onPress: () => reset.mutate({}) }])} />}
      </Card>
      {isOwner && (
        <Card>
          <H2>Managed by (sales person)</H2>
          <Select label="Sales person" value={current ? (current.managed_by_id ?? 0) : null} placeholder="Choose who looks after this retailer"
            options={[{ value: 0, label: 'Me (owner)' }, ...members.map((e: any) => ({ value: e.id, label: e.name, hint: e.kind === 'delivery' ? 'Delivery person' : 'Sales person' }))]}
            onChange={(v) => place.mutate({ retailer_ids: [rid], employee_id: v ? Number(v) : null })} />
          {!members.length && !team.isLoading && <Muted>No team members yet. Add them in the Team tab.</Muted>}
        </Card>
      )}
      {isOwner && (cats.isLoading ? <Loading /> : cats.error ? <ErrorBox error={cats.error} retry={cats.refetch} /> : (
        <Card>
          <H2>Categories this retailer can buy</H2>
          <Muted>{cats.data.restricted ? 'They see prices for, and can order from, only the chosen categories (a main category includes its sub-categories).' : 'Optional. With none chosen, this retailer sees everything you sell.'}</Muted>
          <CategoryPicker categories={cats.data.offered} selected={sel} onChange={setSel} />
          {cats.data.offered.length > 0 && <Button small title="Save categories" loading={save.isPending} disabled={cats.data.restricted && !sel.length} onPress={() => save.mutate({ category_ids: sel })} />}
        </Card>
      ))}
      {!isOwner && <Body>Ask your distributor to change this retailer's categories.</Body>}
    </Screen>
  );
}
