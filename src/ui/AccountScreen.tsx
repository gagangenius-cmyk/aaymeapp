import React from 'react';
import { View } from 'react-native';
import { colors } from '../lib/theme';
import { AppText } from './AppText';
import * as Application from 'expo-application';
import * as Updates from 'expo-updates';
import { useRouter } from 'expo-router';
import { useAuth } from '../lib/auth';
import { useGet } from '../lib/hooks';
import { useLang } from '../lib/i18n';
import { Row, Chip, H2 } from './kit';
import { Body, Button, Card, ErrorBox, H1, Loading, MenuGroup, MenuLink, Muted, Screen } from './kit';
import { Logo } from './Logo';

/** Profile + sign-out, shared by every role (GET /me). */
export function AccountScreen({ children }: { children?: React.ReactNode }) {
  const { signOut } = useAuth();
  const router = useRouter();
  const { lang, setLang } = useLang();
  const me = useGet<any>('/me');
  return (
    <Screen onRefresh={me.refetch} refreshing={me.isRefetching}>
      <H1>Account</H1>
      {me.isLoading ? <Loading /> : me.error ? <ErrorBox error={me.error} retry={me.refetch} /> : (
        <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
          <View style={{ width: 56, height: 56, borderRadius: 28, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' }}>
            <AppText style={{ color: '#fff', fontSize: 22, fontWeight: '800' }}>{String(me.data.name ?? '?').trim().split(/\s+/).slice(0, 2).map((w: string) => w[0]?.toUpperCase()).join('')}</AppText>
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <Body style={{ fontWeight: '800', fontSize: 18 }}>{me.data.name}</Body>
            <Muted>{String(me.data.role).replace('_', ' ').replace(/^./, (c) => c.toUpperCase())} · {me.data.phone}</Muted>
            {!!me.data.email && <Muted numberOfLines={1}>{me.data.email}{me.data.email_verified ? ' ✓' : ' (not verified)'}</Muted>}
          </View>
        </Card>
      )}
      {children}
      <H2>Language</H2>
      <Row><Chip label="English" active={lang === 'en'} onPress={() => setLang('en')} /><Chip label="हिन्दी" active={lang === 'hi'} onPress={() => setLang('hi')} /></Row>
      <MenuGroup title="Settings"><MenuLink icon="lock-closed" label="Security & privacy" onPress={() => router.push('/security')} /></MenuGroup>
      <Button title="Sign out" variant="danger" onPress={signOut} />
      <Logo size={56} tagline={false} />
      {/* which build and which content this phone is running: the first thing to check when an update does not show */}
      <Muted style={{ textAlign: 'center' }}>{`Version ${Application.nativeApplicationVersion ?? '?'} (build ${Application.nativeBuildVersion ?? '?'}) · ${Updates.isEmbeddedLaunch ? 'built-in content' : `update ${String(Updates.updateId ?? '').slice(0, 8)}`}`}</Muted>
    </Screen>
  );
}
