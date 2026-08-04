import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { AccountRouteShell } from '@/src/components/account/AccountRouteShell';
import { ChatApiError, chatErrorMessage, createClientNonce, listChats, listMessages, markChatRead, sendMessage, type ChatConversation, type ChatMessage } from '@/src/features/chat/api';
import { colors, layout, radius, shadows, spacing, typography } from '@/src/constants/theme';
import { useAuth } from '@/src/context/AuthContext';

function mergeMessages(current: ChatMessage[], incoming: ChatMessage[]) {
  const byId = new Map<number, ChatMessage>();
  [...current, ...incoming].forEach((message) => byId.set(message.id, message));
  return [...byId.values()].sort((left, right) => left.id - right.id);
}

function formatDate(value: string | null) {
  if (!value) return 'Unknown time';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? 'Unknown time' : date.toLocaleString(undefined, { day: 'numeric', hour: '2-digit', minute: '2-digit', month: 'short' });
}

function MessageBubble({ message }: { message: ChatMessage }) {
  return (
    <View style={[styles.messageRow, message.is_mine ? styles.messageRowMine : styles.messageRowOther]}>
      <View style={[styles.bubble, message.is_mine ? styles.bubbleMine : styles.bubbleOther]}>
        <Text selectable style={[styles.messageText, message.is_mine && styles.messageTextMine]}>{message.body}</Text>
        <Text style={[styles.messageTime, message.is_mine && styles.messageTimeMine]}>{formatDate(message.created_at)}</Text>
      </View>
    </View>
  );
}

export default function ChatDetailScreen() {
  const { id: rawId } = useLocalSearchParams<{ id?: string }>();
  const conversationId = Number(rawId);
  const { token } = useAuth();
  const [conversation, setConversation] = useState<ChatConversation | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [error, setError] = useState<ChatApiError | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const pendingNonce = useRef<string | null>(null);
  const pendingText = useRef<string | null>(null);
  const readCursor = useRef(0);

  const markLatestRead = useCallback((items: ChatMessage[]) => {
    const latest = items[items.length - 1]?.id ?? 0;
    if (!token || latest < 1 || latest <= readCursor.current) return;
    readCursor.current = latest;
    void markChatRead(token, conversationId, latest).catch(() => undefined);
  }, [conversationId, token]);

  const loadInitial = useCallback(async () => {
    if (!token || !Number.isInteger(conversationId) || conversationId < 1) {
      setStatus('error');
      setError(new ChatApiError(404, 'gfvw_chat_not_found'));
      return;
    }
    setRefreshing(true);
    setStatus('loading');
    try {
      const [chatPage, messagePage] = await Promise.all([listChats(token, 1, 50), listMessages(token, conversationId, 0, 50)]);
      setConversation(chatPage.items.find((item) => item.id === conversationId) ?? null);
      const ordered = mergeMessages([], messagePage.items);
      setMessages(ordered);
      setHasMore(messagePage.has_more);
      setError(null);
      setStatus('ready');
      markLatestRead(ordered);
    } catch (value) {
      setError(value instanceof Error ? value as ChatApiError : null);
      setStatus('error');
    } finally {
      setRefreshing(false);
    }
  }, [conversationId, markLatestRead, token]);

  useEffect(() => {
    const timer = setTimeout(() => void loadInitial(), 0);
    return () => clearTimeout(timer);
  }, [loadInitial]);

  const loadOlder = async () => {
    const beforeId = messages[0]?.id;
    if (!token || !beforeId || loadingOlder) return;
    setLoadingOlder(true);
    try {
      const result = await listMessages(token, conversationId, beforeId, 50);
      setMessages((current) => mergeMessages(current, result.items));
      setHasMore(result.has_more);
    } catch (value) {
      setError(value instanceof Error ? value as ChatApiError : null);
    } finally {
      setLoadingOlder(false);
    }
  };

  const submit = async () => {
    if (!token || sending || !text.trim()) return;
    const body = text;
    if (pendingText.current && pendingText.current !== body) pendingNonce.current = null;
    const nonce = pendingNonce.current ?? createClientNonce();
    pendingNonce.current = nonce;
    pendingText.current = body;
    setSending(true);
    try {
      const message = await sendMessage(token, conversationId, body, nonce);
      setMessages((current) => mergeMessages(current, [message]));
      setText('');
      pendingNonce.current = null;
      pendingText.current = null;
      setError(null);
    } catch (value) {
      setError(value instanceof Error ? value as ChatApiError : null);
    } finally {
      setSending(false);
    }
  };

  const title = conversation?.counterpart.display_name ?? 'Chat';
  const role = conversation?.counterpart.role === 'vendor' ? 'Vendor' : conversation?.counterpart.role === 'buyer' ? 'Buyer' : '';

  return (
    <AccountRouteShell descriptionKey="account.ordersReadOnlyDescription" hideDescription title="Chat" titleKey="account.menu.messages" workspaceTab="chats">
      <Pressable accessibilityLabel="Back to chats" accessibilityRole="button" onPress={() => router.replace('/account/chats' as never)} style={styles.backLink}><Text style={styles.backLinkText}>← Back to chats</Text></Pressable>
      <View style={styles.detailHeader}>
        <Text numberOfLines={1} style={styles.heading}>{title}</Text>
        {role ? <Text style={styles.role}>{role} · Order #{conversation?.order.number ?? '—'}</Text> : null}
      </View>
      <Pressable accessibilityLabel="Refresh conversation" accessibilityRole="button" disabled={refreshing || status === 'loading'} onPress={() => void loadInitial()} style={styles.refresh}>
        {refreshing ? <ActivityIndicator color={colors.primary} size="small" /> : <Text style={styles.refreshText}>Refresh</Text>}
      </Pressable>
      {status === 'loading' ? <View style={styles.state}><ActivityIndicator color={colors.primary} /><Text style={styles.stateText}>Loading messages…</Text></View> : null}
      {status === 'error' ? <View style={styles.state}><Text style={styles.stateText}>{chatErrorMessage(error)}</Text><Pressable accessibilityRole="button" onPress={() => void loadInitial()} style={styles.retry}><Text style={styles.retryText}>Try again</Text></Pressable></View> : null}
      {status === 'ready' && hasMore ? <Pressable accessibilityRole="button" disabled={loadingOlder} onPress={() => void loadOlder()} style={styles.older}><Text style={styles.olderText}>{loadingOlder ? 'Loading…' : 'Load older messages'}</Text></Pressable> : null}
      {status === 'ready' && messages.length === 0 ? <View style={styles.state}><Text style={styles.stateTitle}>No messages yet</Text><Text style={styles.stateText}>Send a message to start this conversation.</Text></View> : null}
      {status === 'ready' ? messages.map((message) => <MessageBubble key={message.id} message={message} />) : null}
      {error && status === 'ready' ? <Text style={styles.inlineError}>{chatErrorMessage(error)}</Text> : null}
      <View style={styles.composer}>
        <TextInput accessibilityLabel="Message text" editable={!sending} maxLength={4000} multiline onChangeText={setText} placeholder="Write a message" placeholderTextColor={colors.mutedText} style={styles.input} value={text} />
        <Pressable accessibilityLabel="Send message" accessibilityRole="button" disabled={sending || !text.trim()} onPress={() => void submit()} style={[styles.send, (sending || !text.trim()) && styles.sendDisabled]}>
          <Text style={styles.sendText}>{sending ? 'Sending…' : 'Send'}</Text>
        </Pressable>
      </View>
    </AccountRouteShell>
  );
}

const styles = StyleSheet.create({
  backLink: { alignSelf: 'flex-start', marginTop: spacing.md, minHeight: layout.minTouchTarget, justifyContent: 'center' },
  backLinkText: { ...typography.label, color: colors.primaryDark },
  detailHeader: { marginTop: spacing.sm },
  heading: { ...typography.h2, color: colors.text },
  role: { ...typography.caption, color: colors.mutedText, marginTop: spacing.xs },
  refresh: { alignItems: 'center', alignSelf: 'flex-end', borderColor: colors.border, borderRadius: radius.pill, borderWidth: 1, justifyContent: 'center', minHeight: layout.minTouchTarget, marginTop: spacing.sm, paddingHorizontal: spacing.md },
  refreshText: { ...typography.label, color: colors.primaryDark },
  state: { alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.xxl },
  stateTitle: { ...typography.h2, color: colors.text },
  stateText: { ...typography.body, color: colors.mutedText, textAlign: 'center' },
  retry: { alignItems: 'center', backgroundColor: colors.primary, borderRadius: radius.pill, justifyContent: 'center', minHeight: layout.minTouchTarget, paddingHorizontal: spacing.lg },
  retryText: { ...typography.label, color: colors.surface },
  older: { alignItems: 'center', alignSelf: 'center', borderColor: colors.border, borderRadius: radius.pill, borderWidth: 1, justifyContent: 'center', marginTop: spacing.md, minHeight: layout.minTouchTarget, paddingHorizontal: spacing.md },
  olderText: { ...typography.label, color: colors.primaryDark },
  messageRow: { flexDirection: 'row', marginTop: spacing.sm },
  messageRowMine: { justifyContent: 'flex-end' },
  messageRowOther: { justifyContent: 'flex-start' },
  bubble: { borderRadius: radius.lg, maxWidth: '84%', padding: spacing.md, ...shadows.card },
  bubbleMine: { backgroundColor: colors.primary },
  bubbleOther: { backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1 },
  messageText: { ...typography.body, color: colors.text },
  messageTextMine: { color: colors.surface },
  messageTime: { ...typography.caption, color: colors.mutedText, marginTop: spacing.xs },
  messageTimeMine: { color: colors.onDarkMuted },
  inlineError: { ...typography.caption, color: colors.danger, marginTop: spacing.sm },
  composer: { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radius.lg, borderWidth: 1, gap: spacing.sm, marginTop: spacing.lg, padding: spacing.sm },
  input: { ...typography.body, color: colors.text, minHeight: 80, padding: spacing.sm, textAlignVertical: 'top' },
  send: { alignItems: 'center', alignSelf: 'flex-end', backgroundColor: colors.primary, borderRadius: radius.pill, justifyContent: 'center', minHeight: layout.minTouchTarget, paddingHorizontal: spacing.lg },
  sendDisabled: { opacity: 0.5 },
  sendText: { ...typography.label, color: colors.surface },
});
