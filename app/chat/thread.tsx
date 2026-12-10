import React, { useRef, useState } from 'react';
import { AppText as Text } from '../../src/ui/AppText';
import { FlatList, KeyboardAvoidingView, Platform, Pressable, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Stack, useLocalSearchParams } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { SafeAreaView } from 'react-native-safe-area-context';
import { api, newKey } from '../../src/lib/api';
import { isSocketConnected } from '../../src/lib/socket';
import { useAuth } from '../../src/lib/auth';
import { colors } from '../../src/lib/theme';

/** One conversation. Refreshes every few seconds; each message carries a client_id so a retry never posts it twice. */
export default function Thread() {
  const { distributor_id, retailer_id, name } = useLocalSearchParams<{ distributor_id: string; retailer_id: string; name?: string }>();
  const { session } = useAuth();
  const qc = useQueryClient();
  const pair = { distributor_id: Number(distributor_id), retailer_id: Number(retailer_id) };
  const key = ['/chat/messages', pair];
  const q = useQuery({ queryKey: key, queryFn: () => api<any>('/chat/messages', { query: pair }), refetchInterval: () => (isSocketConnected() ? 60_000 : 4000) });
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const list = useRef<FlatList>(null);

  async function send() {
    const body = text.trim(); if (!body) return;
    setSending(true);
    try { await api('/chat/messages', { body: { ...pair, body, client_id: newKey() } }); setText(''); await qc.invalidateQueries({ queryKey: key }); }
    finally { setSending(false); }
  }

  const msgs = q.data?.messages ?? [];
  return (
    <SafeAreaView edges={['bottom']} style={{ flex: 1, backgroundColor: colors.bg }}>
      <Stack.Screen options={{ title: name ?? 'Chat' }} />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={90}>
        <FlatList ref={list} data={msgs} keyExtractor={(m: any) => String(m.id)} contentContainerStyle={{ padding: 12, gap: 8 }}
          onContentSizeChange={() => list.current?.scrollToEnd({ animated: false })}
          renderItem={({ item: m }: any) => {
            const mine = m.sender_id === session?.id;
            const seen = mine && q.data?.peer_last_read_id >= m.id;
            return (
              <View style={{ alignSelf: mine ? 'flex-end' : 'flex-start', maxWidth: '80%', backgroundColor: mine ? colors.primary : colors.surface, borderWidth: mine ? 0 : 1, borderColor: colors.border, borderRadius: 16, borderBottomRightRadius: mine ? 4 : 16, borderBottomLeftRadius: mine ? 16 : 4, paddingHorizontal: 12, paddingVertical: 8, gap: 2 }}>
                <Text style={{ color: mine ? '#fff' : colors.text, fontSize: 15, lineHeight: 21 }}>{m.body}</Text>
                <Text style={{ color: mine ? '#FFFFFFB3' : colors.muted, fontSize: 10.5, alignSelf: 'flex-end' }}>{new Date(m.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}{mine ? (seen ? ' ✓✓' : ' ✓') : ''}</Text>
              </View>
            );
          }} />
        <View style={{ flexDirection: 'row', gap: 8, paddingHorizontal: 10, paddingVertical: 8, alignItems: 'flex-end', backgroundColor: colors.surface, borderTopWidth: 1, borderColor: colors.border }}>
          <TextInput value={text} onChangeText={setText} placeholder="Message" placeholderTextColor="#9AA3B0" multiline accessibilityLabel="Message"
            style={{ flex: 1, backgroundColor: colors.surface2, color: colors.text, borderRadius: 22, paddingHorizontal: 16, paddingVertical: 11, maxHeight: 110, fontSize: 15 }} />
          <Pressable onPress={send} disabled={!text.trim() || sending} accessibilityRole="button" accessibilityLabel="Send"
            style={({ pressed }) => ({ width: 46, height: 46, borderRadius: 23, backgroundColor: text.trim() ? colors.primary : colors.border, alignItems: 'center', justifyContent: 'center', opacity: pressed || sending ? 0.7 : 1 })}>
            <Ionicons name="send" size={20} color="#fff" />
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
