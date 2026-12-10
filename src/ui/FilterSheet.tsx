import React, { useEffect, useState } from 'react';
import { Modal, Pressable, ScrollView, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, radius, shadow } from '../lib/theme';
import { tr } from '../lib/i18n';
import { AppText as Text } from './AppText';
import { tap } from './motion';

/*
 * Shopping-site style sorting and filtering: a bar with "Sort" and "Filter" buttons, the filters in use as removable chips,
 * a bottom sheet to pick the sort order, and a full filter sheet with groups on the left and options on the right,
 * applied together with one button (nothing reloads while the person is still choosing).
 */

export type Option = { value: string; label: string; count?: number };
export type FilterGroup = { key: string; title: string; options: Option[] };
export type FilterValues = Record<string, string>;   // group key -> chosen value ('' = any)

/** Bottom sheet with a dimmed backdrop; tap outside or the X to close. */
function Sheet({ open, onClose, title, children, footer, tall }: { open: boolean; onClose: () => void; title: string; children: React.ReactNode; footer?: React.ReactNode; tall?: boolean }) {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={open} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <Pressable style={{ flex: 1, backgroundColor: '#0B1F4466' }} onPress={onClose} accessibilityLabel={tr('Close')} />
      <View style={{ backgroundColor: colors.surface, borderTopLeftRadius: 20, borderTopRightRadius: 20, maxHeight: tall ? '85%' : '70%', height: tall ? '85%' : undefined, paddingBottom: insets.bottom }}>
        <View style={{ alignItems: 'center', paddingTop: 8 }}><View style={{ width: 40, height: 4, borderRadius: 2, backgroundColor: colors.border }} /></View>
        <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 1, borderColor: colors.border }}>
          <Text style={{ flex: 1, fontSize: 17, fontWeight: '800', color: colors.text }}>{title}</Text>
          <Pressable onPress={onClose} hitSlop={12} accessibilityRole="button" accessibilityLabel={tr('Close')}><Ionicons name="close" size={24} color={colors.text} /></Pressable>
        </View>
        <View style={{ flex: tall ? 1 : undefined }}>{children}</View>
        {footer}
      </View>
    </Modal>
  );
}

const Radio = ({ on }: { on: boolean }) => (
  <View style={{ width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: on ? colors.primary : '#B8C0CC', alignItems: 'center', justifyContent: 'center' }}>
    {on && <View style={{ width: 11, height: 11, borderRadius: 6, backgroundColor: colors.primary }} />}
  </View>
);

function BarButton({ icon, label, badge, onPress }: { icon: keyof typeof Ionicons.glyphMap; label: string; badge?: number; onPress: () => void }) {
  return (
    <Pressable onPress={() => { tap('light'); onPress(); }} accessibilityRole="button" accessibilityLabel={label}
      style={({ pressed }) => ({ flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: 46, backgroundColor: pressed ? colors.surface2 : colors.surface })}>
      <Ionicons name={icon} size={18} color={colors.text} />
      <Text style={{ fontWeight: '700', fontSize: 14.5, color: colors.text }} numberOfLines={1}>{label}</Text>
      {!!badge && <View style={{ minWidth: 20, height: 20, borderRadius: 10, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 5 }}><Text style={{ color: '#fff', fontSize: 11.5, fontWeight: '800' }}>{badge}</Text></View>}
    </Pressable>
  );
}

/**
 * Sort + Filter bar with the chips of the filters in use. `values` holds the chosen option per group ('' = any);
 * the filter sheet edits a draft and hands it back only when "Apply" is pressed.
 */
export function SortFilterBar({ sorts, sort, onSort, groups, values, onApply, total }: {
  sorts: Option[]; sort: string; onSort: (v: string) => void;
  groups: FilterGroup[]; values: FilterValues; onApply: (v: FilterValues) => void; total?: number;
}) {
  const [sortOpen, setSortOpen] = useState(false);
  const [filterOpen, setFilterOpen] = useState(false);
  const [draft, setDraft] = useState<FilterValues>(values);
  const [tab, setTab] = useState(groups[0]?.key ?? '');
  useEffect(() => { if (filterOpen) setDraft(values); }, [filterOpen]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!groups.some((g) => g.key === tab) && groups[0]) setTab(groups[0].key); }, [groups, tab]);

  const used = groups.filter((g) => values[g.key]);
  const sortLabel = sorts.find((s) => s.value === sort)?.label ?? sorts[0]?.label;
  const group = groups.find((g) => g.key === tab);
  const draftCount = groups.filter((g) => draft[g.key]).length;

  return (
    <View style={{ gap: 10 }}>
      <View style={{ flexDirection: 'row', borderRadius: radius.md, overflow: 'hidden', borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, ...shadow }}>
        <BarButton icon="swap-vertical" label={sort === sorts[0]?.value ? tr('Sort') : tr(sortLabel ?? 'Sort')} onPress={() => setSortOpen(true)} />
        <View style={{ width: 1, backgroundColor: colors.border, marginVertical: 10 }} />
        <BarButton icon="options-outline" label={tr('Filter')} badge={used.length} onPress={() => setFilterOpen(true)} />
      </View>

      {(used.length > 0 || total != null) && (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, alignItems: 'center' }} style={{ flex: 1, flexGrow: 1 }}>
            {total != null && <Text style={{ color: colors.muted, fontSize: 13, marginRight: 4 }}>{`${total} ${tr(total === 1 ? 'product' : 'products')}`}</Text>}
            {used.map((g) => {
              const o = g.options.find((x) => x.value === values[g.key]);
              return (
                <Pressable key={g.key} onPress={() => onApply({ ...values, [g.key]: '' })} accessibilityRole="button" accessibilityLabel={`${tr('Remove')} ${o?.label ?? ''}`}
                  style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingLeft: 12, paddingRight: 8, paddingVertical: 7, borderRadius: 99, backgroundColor: colors.primary + '14', borderWidth: 1, borderColor: colors.primary + '55' }}>
                  <Text style={{ color: colors.primary, fontWeight: '700', fontSize: 13 }}>{tr(o?.label ?? '')}</Text>
                  <Ionicons name="close-circle" size={16} color={colors.primary} />
                </Pressable>
              );
            })}
          </ScrollView>
          {used.length > 0 && <Pressable onPress={() => onApply(Object.fromEntries(groups.map((g) => [g.key, ''])))} hitSlop={8}><Text style={{ color: colors.primary, fontWeight: '800', fontSize: 13 }}>{tr('Clear all')}</Text></Pressable>}
        </View>
      )}

      <Sheet open={sortOpen} onClose={() => setSortOpen(false)} title={tr('Sort by')}>
        {sorts.map((s) => (
          <Pressable key={s.value} onPress={() => { tap('light'); onSort(s.value); setSortOpen(false); }} accessibilityRole="radio" accessibilityState={{ checked: sort === s.value }}
            style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 16, minHeight: 54, backgroundColor: pressed ? colors.surface2 : colors.surface })}>
            <Text style={{ flex: 1, fontSize: 15.5, color: colors.text, fontWeight: sort === s.value ? '700' : '500' }}>{tr(s.label)}</Text>
            <Radio on={sort === s.value} />
          </Pressable>
        ))}
      </Sheet>

      <Sheet open={filterOpen} onClose={() => setFilterOpen(false)} title={tr('Filters')} tall
        footer={
          <View style={{ flexDirection: 'row', gap: 12, padding: 12, borderTopWidth: 1, borderColor: colors.border }}>
            <Pressable onPress={() => setDraft(Object.fromEntries(groups.map((g) => [g.key, ''])))} accessibilityRole="button"
              style={{ flex: 1, minHeight: 50, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' }}>
              <Text style={{ fontWeight: '700', fontSize: 15, color: colors.text }}>{tr('Clear all')}</Text>
            </Pressable>
            <Pressable onPress={() => { tap('light'); onApply(draft); setFilterOpen(false); }} accessibilityRole="button"
              style={{ flex: 1.4, minHeight: 50, borderRadius: radius.md, backgroundColor: colors.cta, alignItems: 'center', justifyContent: 'center' }}>
              <Text style={{ fontWeight: '800', fontSize: 15, color: '#fff' }}>{draftCount ? `${tr('Apply')} (${draftCount})` : tr('Apply')}</Text>
            </Pressable>
          </View>
        }>
        <View style={{ flex: 1, flexDirection: 'row' }}>
          <ScrollView style={{ width: 128, flexGrow: 0, backgroundColor: colors.surface2 }}>
            {groups.map((g) => {
              const on = g.key === tab;
              return (
                <Pressable key={g.key} onPress={() => setTab(g.key)} accessibilityRole="tab" accessibilityState={{ selected: on }}
                  style={{ minHeight: 56, justifyContent: 'center', paddingHorizontal: 14, backgroundColor: on ? colors.surface : 'transparent', borderLeftWidth: 3, borderLeftColor: on ? colors.primary : 'transparent' }}>
                  <Text style={{ fontSize: 14, fontWeight: on ? '800' : '600', color: on ? colors.primary : colors.text }}>{tr(g.title)}</Text>
                  {!!draft[g.key] && <View style={{ position: 'absolute', right: 10, top: 12, width: 7, height: 7, borderRadius: 4, backgroundColor: colors.cta }} />}
                </Pressable>
              );
            })}
          </ScrollView>
          <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingVertical: 4 }}>
            {group && [{ value: '', label: group.key === 'brand' ? 'All brands' : 'Any' } as Option, ...group.options].map((o) => {
              const on = (draft[group.key] ?? '') === o.value;
              return (
                <Pressable key={o.value || 'any'} onPress={() => setDraft({ ...draft, [group.key]: o.value })} accessibilityRole="radio" accessibilityState={{ checked: on }}
                  style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, minHeight: 52, backgroundColor: pressed ? colors.surface2 : 'transparent' })}>
                  <Radio on={on} />
                  <Text style={{ flex: 1, fontSize: 15, color: colors.text, fontWeight: on ? '700' : '500' }} numberOfLines={2}>{tr(o.label)}</Text>
                  {o.count != null && <Text style={{ color: colors.muted, fontSize: 13 }}>{o.count}</Text>}
                </Pressable>
              );
            })}
          </ScrollView>
        </View>
      </Sheet>
    </View>
  );
}
