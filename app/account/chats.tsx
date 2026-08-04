import { router } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { listChats, chatErrorMessage, type ChatApiError, type ChatConversation } from '@/src/features/chat/api';
import { AccountRouteShell } from '@/src/components/account/AccountRouteShell';
import { colors, layout, radius, shadows, spacing, typography } from '@/src/constants/theme';
import { useAuth } from '@/src/context/AuthContext';

function formatDate(value: string | null) {
  if (!value) return 'No recent activity';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? 'No recent activity' : date.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
}

function ConversationCard({ item }: { item: ChatConversation }) {
  return (
    <Pressable
      accessibilityLabel={`Open chat with ${item.counterpart.display_name}`}
      accessibilityRole="button"
      onPress={() => router.push(`/account/chats/${item.id}` as never)}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}>
      <View style={styles.cardTop}>
        <View style={styles.cardTitleWrap}>
          <Text numberOfLines={1} style={styles.cardTitle}>{item.counterpart.display_name}</Text>
          <Text style={styles.role}>{item.counterpart.role === 'vendor' ? 'Vendor' : 'Buyer'}</Text>
        </View>
        {item.unread_count > 0 ? <View accessibilityLabel={`${item.unread_count} unread messages`} style={styles.unread}><Text style={styles.unreadText}>{item.unread_count}</Text></View> : null}
      </View>
      <Text style={styles.order}>Order #{item.order.number} · {item.order.status_label}</Text>
      <Text numberOfLines={2} style={styles.preview}>{item.last_message?.body_preview || 'No messages yet'}</Text>
      <Text style={styles.date}>{formatDate(item.updated_at)}</Text>
    </Pressable>
  );
}

export default function ChatsScreen() {
  const { token } = useAuth();
  const [items, setItems] = useState<ChatConversation[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [error, setError] = useState<ChatApiError | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async (nextPage: number, append: boolean) => {
    if (append) setLoadingMore(true);
    else {
      if (nextPage === 1) setRefreshing(true);
      setStatus('loading');
    }
    try {
      const result = await listChats(token, nextPage, 20);
      setItems((current) => append ? [...current, ...result.items.filter((item) => !current.some((existing) => existing.id === item.id))] : result.items);
      setPage(result.page);
      setTotalPages(result.total_pages);
      setError(null);
      setStatus('ready');
    } catch (value) {
      setError(value instanceof Error ? value as ChatApiError : null);
      if (!append) setStatus('error');
    } finally {
      setLoadingMore(false);
      setRefreshing(false);
    }
  }, [token]);

  useEffect(() => {
    if (!token) return undefined;
    const timer = setTimeout(() => void load(1, false), 0);
    return () => clearTimeout(timer);
  }, [load, token]);

  return (
    <AccountRouteShell descriptionKey="account.ordersReadOnlyDescription" hideDescription titleKey="account.menu.messages">
      <Text style={styles.heading}>Chats</Text>
      <Pressable accessibilityLabel="Refresh chats" accessibilityRole="button" disabled={refreshing || status === 'loading'} onPress={() => void load(1, false)} style={styles.refresh}>
        {refreshing ? <ActivityIndicator color={colors.primary} size="small" /> : <Text style={styles.refreshText}>Refresh</Text>}
      </Pressable>
      {status === 'loading' ? <View style={styles.state}><ActivityIndicator color={colors.primary} /><Text style={styles.stateText}>Loading chats…</Text></View> : null}
      {status === 'error' ? <View style={styles.state}><Text style={styles.stateText}>{chatErrorMessage(error)}</Text><Pressable accessibilityRole="button" onPress={() => void load(1, false)} style={styles.retry}><Text style={styles.retryText}>Try again</Text></Pressable></View> : null}
      {status === 'ready' && items.length === 0 ? <View style={styles.state}><Text style={styles.stateTitle}>No chats yet</Text><Text style={styles.stateText}>Your order conversations will appear here.</Text></View> : null}
      {status === 'ready' ? items.map((item) => <ConversationCard item={item} key={item.id} />) : null}
      {status === 'ready' && page < totalPages ? <Pressable accessibilityRole="button" disabled={loadingMore} onPress={() => void load(page + 1, true)} style={styles.loadMore}><Text style={styles.loadMoreText}>{loadingMore ? 'Loading…' : 'Load more'}</Text></Pressable> : null}
    </AccountRouteShell>
  );
}

const styles = StyleSheet.create({
  heading: { ...typography.h2, color: colors.text, marginTop: spacing.lg },
  refresh: { alignItems: 'center', alignSelf: 'flex-end', borderColor: colors.border, borderRadius: radius.pill, borderWidth: 1, justifyContent: 'center', minHeight: layout.minTouchTarget, marginTop: spacing.sm, paddingHorizontal: spacing.md },
  refreshText: { ...typography.label, color: colors.primaryDark },
  card: { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radius.lg, borderWidth: 1, marginTop: spacing.sm, padding: spacing.md, ...shadows.card },
  cardTop: { alignItems: 'flex-start', flexDirection: 'row', gap: spacing.sm, justifyContent: 'space-between' },
  cardTitleWrap: { flex: 1 },
  cardTitle: { ...typography.label, color: colors.text },
  role: { ...typography.caption, color: colors.primaryDark, marginTop: 2 },
  unread: { alignItems: 'center', backgroundColor: colors.primary, borderRadius: radius.pill, minHeight: 24, minWidth: 24, justifyContent: 'center', paddingHorizontal: spacing.xs },
  unreadText: { ...typography.caption, color: colors.surface, fontWeight: '700' },
  order: { ...typography.caption, color: colors.mutedText, marginTop: spacing.sm },
  preview: { ...typography.body, color: colors.text, marginTop: spacing.sm },
  date: { ...typography.caption, color: colors.mutedText, marginTop: spacing.sm },
  state: { alignItems: 'center', paddingVertical: spacing.xxxl, gap: spacing.sm },
  stateTitle: { ...typography.h2, color: colors.text },
  stateText: { ...typography.body, color: colors.mutedText, textAlign: 'center' },
  retry: { alignItems: 'center', backgroundColor: colors.primary, borderRadius: radius.pill, minHeight: layout.minTouchTarget, justifyContent: 'center', paddingHorizontal: spacing.lg },
  retryText: { ...typography.label, color: colors.surface },
  loadMore: { alignItems: 'center', alignSelf: 'center', backgroundColor: colors.primary, borderRadius: radius.pill, justifyContent: 'center', marginTop: spacing.lg, minHeight: layout.minTouchTarget, paddingHorizontal: spacing.lg },
  loadMoreText: { ...typography.label, color: colors.surface },
  pressed: { opacity: 0.76 },
});
