import React, { createContext, useContext, useEffect } from 'react';
import { Pressable, RefreshControl, StyleProp, Switch, TextInput, TextInputProps, View, ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { HeaderHeightContext } from 'expo-router/react-navigation';
import { TabInsetContext } from './tabInset';
import Animated, { FadeIn, FadeInDown, LinearTransition, useAnimatedStyle, useSharedValue, withRepeat, withSequence, withTiming } from 'react-native-reanimated';
import { colors, gradient, radius, shadow } from '../lib/theme';
import { AppText } from './AppText';
import { tr } from '../lib/i18n';
import { tap, useFocusBorder, usePressScale } from './motion';

const APressable = Animated.createAnimatedComponent(Pressable);
const ATextInput = Animated.createAnimatedComponent(TextInput);

/**
 * Page container. Scrolls smoothly with bounce, pull-to-refresh, and leaves room for whatever is at the bottom:
 * the floating tab bar when inside tabs, the home indicator otherwise. Under a native header it does not add the status-bar gap twice.
 */
export function Screen({ children, scroll = true, onRefresh, refreshing = false }: { children: React.ReactNode; scroll?: boolean; onRefresh?: () => void; refreshing?: boolean }) {
  const insets = useSafeAreaInsets();
  const header = useContext(HeaderHeightContext);
  const tabBar = useContext(TabInsetContext);
  const top = 0;
  const bottom = tabBar + 28 + (tabBar ? 0 : insets.bottom);
  const inner = { padding: 16, gap: 12, paddingTop: 16 + top, paddingBottom: bottom };
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      {!header && insets.top > 0 && <View style={{ height: insets.top, backgroundColor: colors.navy }} />}
      {scroll ? (
        <Animated.ScrollView
          contentContainerStyle={inner} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag"
          showsVerticalScrollIndicator={false} overScrollMode="always" bounces decelerationRate="normal" scrollEventThrottle={16}
          refreshControl={onRefresh ? <RefreshControl refreshing={refreshing} onRefresh={() => { tap('light'); onRefresh(); }} tintColor={colors.cyan} colors={[colors.cyan]} progressBackgroundColor={colors.surface2} progressViewOffset={top} /> : undefined}>
          {children}
        </Animated.ScrollView>
      ) : <View style={[{ flex: 1 }, inner]}>{children}</View>}
    </View>
  );
}

export const H1 = ({ children }: { children: React.ReactNode }) => (
  <Animated.View entering={FadeInDown.duration(320)}><AppText style={{ color: colors.text, fontSize: 28, fontWeight: '800', letterSpacing: -0.5 }}>{children}</AppText></Animated.View>
);
export const H2 = ({ children }: { children: React.ReactNode }) => <AppText style={{ color: colors.text, fontSize: 18, fontWeight: '700', marginTop: 4, letterSpacing: -0.2 }}>{children}</AppText>;
export const Muted = ({ children, style, numberOfLines }: { children: React.ReactNode; style?: any; numberOfLines?: number }) => <AppText numberOfLines={numberOfLines} style={[{ color: colors.muted, fontSize: 13, lineHeight: 19 }, style]}>{children}</AppText>;
export const Body = ({ children, style, selectable }: { children: React.ReactNode; style?: any; selectable?: boolean }) => <AppText selectable={selectable} style={[{ color: colors.text, fontSize: 15, lineHeight: 21 }, style]}>{children}</AppText>;

/** Raised surface. Fades up when it appears, glides when neighbours change, springs when pressed. */
export function Card({ children, style, onPress }: { children: React.ReactNode; style?: StyleProp<ViewStyle>; onPress?: () => void }) {
  const press = usePressScale(0.98);
  const base: StyleProp<ViewStyle> = [{ backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: radius.lg, padding: 16, gap: 8, ...shadow }, style];
  if (!onPress) return <Animated.View entering={FadeInDown.duration(300).springify().damping(20)} layout={LinearTransition.springify().damping(20)} style={base}>{children}</Animated.View>;
  return (
    <Animated.View entering={FadeInDown.duration(300).springify().damping(20)} layout={LinearTransition.springify().damping(20)}>
      <APressable onPress={() => { tap('light'); onPress(); }} {...press.handlers} style={[base, press.style]}>{children}</APressable>
    </Animated.View>
  );
}

export function Button({ title, onPress, loading, variant = 'primary', disabled, small }: { title: string; onPress: () => void; loading?: boolean; variant?: 'primary' | 'ghost' | 'danger'; disabled?: boolean; small?: boolean }) {
  const off = disabled || loading;
  const press = usePressScale(0.97);
  // 44px+ tall even when small, so every button is easy to hit with a thumb
  const box: ViewStyle = { maxWidth: '100%', paddingVertical: small ? 10 : 15, paddingHorizontal: small ? 16 : 22, alignItems: 'center', justifyContent: 'center', borderRadius: radius.md, minHeight: small ? 44 : 52, flexDirection: 'row', gap: 8 };
  const text = variant === 'primary' ? '#fff' : variant === 'danger' ? colors.danger : colors.primary;
  const label = (c: string) => (
    <>
      {loading && <Spinner color={c} />}
      <AppText style={{ color: c, fontWeight: '700', fontSize: small ? 14 : 16, textAlign: 'center' }}>{title}</AppText>
    </>
  );
  const go = () => { tap(variant === 'danger' ? 'medium' : 'light'); onPress(); };
  const a11y = { accessibilityRole: 'button' as const, accessibilityState: { disabled: !!off, busy: !!loading }, accessibilityLabel: title };
  if (variant === 'primary') {
    // disabled: a flat grey button (a see-through orange one with a shadow drew a box inside the box on Android)
    if (disabled && !loading) return (
      <View {...a11y} style={[box, { backgroundColor: colors.border }]}>{label(colors.muted)}</View>
    );
    return (
      <APressable onPress={go} disabled={off} {...press.handlers} {...a11y} style={[{ borderRadius: radius.md }, loading ? { opacity: 0.85 } : shadow, press.style]}>
        <LinearGradient colors={gradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={box}>{label(text)}</LinearGradient>
      </APressable>
    );
  }
  return (
    <APressable onPress={go} disabled={off} {...press.handlers} {...a11y}
      style={[box, { opacity: off ? 0.45 : 1, borderWidth: 1, borderColor: variant === 'danger' ? colors.danger + '66' : colors.primary + '40', backgroundColor: variant === 'danger' ? colors.danger + '0F' : colors.primary + '0D' }, press.style]}>
      {label(text)}
    </APressable>
  );
}

/** Tiny rotating arc: lighter than ActivityIndicator and themeable. */
function Spinner({ color }: { color: string }) {
  const r = useSharedValue(0);
  useEffect(() => { r.value = withRepeat(withTiming(360, { duration: 800 }), -1, false); }, [r]);
  const s = useAnimatedStyle(() => ({ transform: [{ rotate: `${r.value}deg` }] }));
  return <Animated.View style={[{ width: 16, height: 16, borderRadius: 8, borderWidth: 2, borderColor: color + '55', borderTopColor: color }, s]} />;
}

export function Field({ label, error, ...p }: TextInputProps & { label: string; error?: string }) {
  const focus = useFocusBorder(colors.border, colors.cyan, !!error);
  return (
    <View style={{ gap: 6 }}>
      <AppText style={{ color: colors.text, fontSize: 13.5, fontWeight: '600' }}>{tr(label)}</AppText>
      <ATextInput placeholderTextColor="#9AA3B0" autoCapitalize="none" selectionColor={colors.cyan} accessibilityLabel={tr(label)} {...p} value={p.value ?? ''} placeholder={p.placeholder ? tr(p.placeholder) : undefined}
        onFocus={(e) => { focus.onFocus(); p.onFocus?.(e); }} onBlur={(e) => { focus.onBlur(); p.onBlur?.(e); }}
        style={[{ backgroundColor: colors.surface, color: colors.text, borderRadius: radius.md, borderWidth: 1.5, paddingHorizontal: 14, paddingVertical: 13, minHeight: 50, fontSize: 16, fontFamily: 'Inter_400Regular' }, focus.style, p.style as any]} />
      {!!error && <Animated.View entering={FadeIn.duration(200)}><AppText style={{ color: colors.danger, fontSize: 12 }}>{error}</AppText></Animated.View>}
    </View>
  );
}

export function Toggle({ label, help, value, onChange, disabled }: { label: string; help?: string; value: boolean; onChange: (v: boolean) => void; disabled?: boolean }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, opacity: disabled ? 0.45 : 1 }}>
      <View style={{ flex: 1 }}>
        <Body>{label}</Body>
        {!!help && <Muted>{help}</Muted>}
      </View>
      <Switch value={value} onValueChange={(v) => { tap('light'); onChange(v); }} disabled={disabled} trackColor={{ true: colors.blue, false: colors.border }} thumbColor="#fff" ios_backgroundColor={colors.border} />
    </View>
  );
}

export function Chip({ label, active, onPress, tone }: { label: string; active?: boolean; onPress?: () => void; tone?: 'ok' | 'warn' | 'danger' }) {
  const press = usePressScale(0.94);
  const c = tone ? colors[tone] : active ? colors.cyan : colors.border;
  const body = (
    <AppText style={{ color: tone ? colors[tone] : active ? colors.primary : colors.muted, fontSize: 12.5, fontWeight: active || tone ? '700' : '500' }}>{label}</AppText>
  );
  const box: ViewStyle = { maxWidth: '100%', paddingHorizontal: 14, paddingVertical: 8, borderRadius: 99, borderWidth: 1, borderColor: c, backgroundColor: tone ? colors[tone] + '1A' : active ? colors.primary + '1A' : colors.surface };
  if (!onPress) return <View style={box}>{body}</View>;
  return <APressable onPress={() => { tap('light'); onPress(); }} {...press.handlers} accessibilityRole="button" accessibilityState={{ selected: !!active }} style={[box, press.style]}>{body}</APressable>;
}

/** One scrolling line of filter chips ([value, label] pairs), the way shopping apps show filters: never wraps over several lines. */
export function Tabs<T>({ options, value, onChange }: { options: ReadonlyArray<ReadonlyArray<any>>; value: T; onChange: (v: T) => void }) {
  return (
    <Animated.ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }} style={{ flexGrow: 0 }}>
      {options.map(([v, l]) => <Chip key={String(v)} label={String(l)} active={value === v} onPress={() => onChange(v as T)} />)}
    </Animated.ScrollView>
  );
}

export const Row = ({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) => <View style={[{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }, style]}>{children}</View>;

export function Stat({ label, value, tone }: { label: string; value: string | number; tone?: 'ok' | 'warn' | 'danger' }) {
  const c = tone ? colors[tone] : colors.primary;
  return (
    <Card style={{ flex: 1, minWidth: 140, gap: 4, borderLeftWidth: 4, borderLeftColor: c }}>
      <Muted numberOfLines={1}>{label}</Muted>
      <AppText numberOfLines={1} adjustsFontSizeToFit style={{ color: tone ? colors[tone] : colors.text, fontSize: 22, fontWeight: '800', letterSpacing: -0.4 }}>{value}</AppText>
    </Card>
  );
}

export const Empty = ({ text }: { text: string }) => (
  <Animated.View entering={FadeIn.duration(400)} style={{ padding: 40, alignItems: 'center', gap: 10 }}>
    <View style={{ width: 64, height: 64, borderRadius: 32, backgroundColor: colors.primary + '12', alignItems: 'center', justifyContent: 'center' }}>
      <Ionicons name="file-tray-outline" size={30} color={colors.primary} />
    </View>
    <Muted style={{ textAlign: 'center', maxWidth: 300 }}>{text}</Muted>
  </Animated.View>
);

/** Shimmering placeholder cards while data loads: the layout is already there, so nothing jumps. */
export function Loading() {
  const o = useSharedValue(0.45);
  useEffect(() => { o.value = withRepeat(withSequence(withTiming(1, { duration: 700 }), withTiming(0.45, { duration: 700 })), -1, false); }, [o]);
  const s = useAnimatedStyle(() => ({ opacity: o.value }));
  const bar = (w: string, h = 12) => <View style={{ width: w as any, height: h, borderRadius: 6, backgroundColor: colors.surface2 }} />;
  return (
    <View style={{ gap: 12 }} accessibilityLabel="Loading" accessibilityRole="progressbar">
      {[0, 1, 2].map((i) => (
        <Animated.View key={i} style={[{ backgroundColor: colors.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, padding: 16, gap: 10 }, s]}>
          {bar('55%', 15)}{bar('85%')}{bar('40%')}
        </Animated.View>
      ))}
    </View>
  );
}

export const ErrorBox = ({ error, retry }: { error: unknown; retry?: () => void }) => (
  <Animated.View entering={FadeInDown.duration(260)}>
    <Card style={{ borderColor: colors.danger + '88' }}>
      <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
        <Ionicons name="alert-circle" size={20} color={colors.danger} />
        <AppText style={{ color: colors.danger, flex: 1 }}>{(error as Error)?.message ?? 'Something went wrong'}</AppText>
      </View>
      {retry && <Button title="Try again" variant="ghost" small onPress={retry} />}
    </Card>
  </Animated.View>
);

const TILE_TINTS = [colors.primary, '#FB641B', '#388E3C', '#8E44AD', colors.warn, '#00897B', colors.danger];
export type Action = { icon: keyof typeof Ionicons.glyphMap; label: string; onPress: () => void; badge?: number };

/** Quick actions as a grid of tiles (4 to a row on phones): each icon sits in its own tinted circle so tiles are easy to tell apart. */
export function ActionGrid({ actions, columns = 4 }: { actions: Action[]; columns?: number }) {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', backgroundColor: colors.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, paddingVertical: 8, ...shadow }}>
      {actions.map((a, i) => {
        const c = TILE_TINTS[i % TILE_TINTS.length];
        return (
          <Pressable key={a.label} onPress={() => { tap('light'); a.onPress(); }} accessibilityRole="button" accessibilityLabel={tr(a.label)}
            style={({ pressed }) => ({ width: `${100 / columns}%` as any, alignItems: 'center', gap: 6, paddingVertical: 12, paddingHorizontal: 4, opacity: pressed ? 0.6 : 1 })}>
            <View style={{ width: 48, height: 48, borderRadius: 16, backgroundColor: c + '14', alignItems: 'center', justifyContent: 'center' }}>
              <Ionicons name={a.icon} size={24} color={c} />
              {!!a.badge && <View style={{ position: 'absolute', top: -4, right: -6, minWidth: 18, height: 18, borderRadius: 9, backgroundColor: colors.danger, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 }}><AppText style={{ color: '#fff', fontSize: 10.5, fontWeight: '800' }}>{a.badge}</AppText></View>}
            </View>
            <AppText numberOfLines={2} style={{ color: colors.text, fontSize: 12, fontWeight: '600', textAlign: 'center', lineHeight: 15 }}>{a.label}</AppText>
          </Pressable>
        );
      })}
    </View>
  );
}

/** A section title with an optional action on the right ("See all"). */
export const Section = ({ title, action, onAction }: { title: string; action?: string; onAction?: () => void }) => (
  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 8 }}>
    <AppText style={{ color: colors.text, fontSize: 18, fontWeight: '800', letterSpacing: -0.2 }}>{title}</AppText>
    {!!action && <Pressable onPress={onAction} hitSlop={10} accessibilityRole="button"><AppText style={{ color: colors.primary, fontWeight: '700', fontSize: 14 }}>{action}</AppText></Pressable>}
  </View>
);

/** A message in a tinted box with an icon: form errors, warnings ("store is closed"), tips. Easier to notice than red text. */
export function Notice({ children, tone = 'danger' }: { children: React.ReactNode; tone?: 'danger' | 'warn' | 'ok' | 'info' }) {
  const c = tone === 'info' ? colors.primary : colors[tone];
  const icon: keyof typeof Ionicons.glyphMap = tone === 'danger' ? 'alert-circle' : tone === 'warn' ? 'warning' : tone === 'ok' ? 'checkmark-circle' : 'information-circle';
  return (
    <Animated.View entering={FadeIn.duration(200)} accessibilityRole="alert" style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start', backgroundColor: c + '12', borderColor: c + '40', borderWidth: 1, borderRadius: radius.md, padding: 12 }}>
      <Ionicons name={icon} size={20} color={c} />
      <AppText style={{ flex: 1, color: colors.text, fontSize: 14, lineHeight: 20 }}>{children}</AppText>
    </Animated.View>
  );
}

export const inr = (v: string | number | null | undefined) => '₹' + Number(v ?? 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const InGroup = createContext(false);

/** Menu rows grouped in one card under a small heading, with hairlines between rows (instead of a long stack of separate cards). */
export function MenuGroup({ title, children }: { title?: string; children: React.ReactNode }) {
  const rows = React.Children.toArray(children).filter(Boolean);
  if (!rows.length) return null;
  return (
    <View style={{ gap: 8 }}>
      {!!title && <AppText style={{ color: colors.muted, fontSize: 13, fontWeight: '700', marginTop: 6, marginLeft: 4 }}>{title}</AppText>}
      <View style={{ backgroundColor: colors.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, overflow: 'hidden', ...shadow }}>
        <InGroup.Provider value>
          {rows.map((r, i) => <View key={i} style={i ? { borderTopWidth: 1, borderTopColor: colors.border, marginLeft: 66 } : undefined}>{r}</View>)}
        </InGroup.Provider>
      </View>
    </View>
  );
}

export function MenuLink({ icon, label, onPress, badge, hint }: { icon: keyof typeof Ionicons.glyphMap; label: string; onPress: () => void; badge?: number; hint?: string }) {
  const press = usePressScale(0.98);
  const grouped = useContext(InGroup);
  const row = (
    <>
      <View style={{ width: 38, height: 38, borderRadius: 12, backgroundColor: colors.blue + '14', alignItems: 'center', justifyContent: 'center' }}>
        <Ionicons name={icon} size={19} color={colors.cyan} />
      </View>
      <View style={{ flex: 1 }}>
        <AppText style={{ color: colors.text, fontSize: 15, fontWeight: '500' }}>{label}</AppText>
        {!!hint && <AppText style={{ color: colors.muted, fontSize: 12.5 }}>{hint}</AppText>}
      </View>
      {!!badge && <AppText style={{ color: '#fff', backgroundColor: colors.danger, borderRadius: 99, paddingHorizontal: 8, fontSize: 12, fontWeight: '700', overflow: 'hidden' }}>{badge}</AppText>}
      <Ionicons name="chevron-forward" size={18} color={colors.muted} />
    </>
  );
  if (grouped) return (
    <Pressable onPress={() => { tap('light'); onPress(); }} accessibilityRole="button" accessibilityLabel={label}
      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 14, minHeight: 58, backgroundColor: pressed ? colors.surface2 : colors.surface })}>
      {row}
    </Pressable>
  );
  return (
    <Animated.View entering={FadeInDown.duration(280)}>
      <APressable onPress={() => { tap('light'); onPress(); }} {...press.handlers} accessibilityRole="button" accessibilityLabel={label}
        style={[{ flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: radius.lg, padding: 14, minHeight: 60, ...shadow }, press.style]}>
        {row}
      </APressable>
    </Animated.View>
  );
}
