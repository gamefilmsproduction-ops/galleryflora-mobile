import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { ChatApiError, openOrderChat } from '@/src/features/chat/api';
import { colors, layout, radius, spacing, typography } from '@/src/constants/theme';
import { useAuth } from '@/src/context/AuthContext';

type OrderChatAudience = 'seller' | 'buyer';

type OrderChatActionProps = {
  audience: OrderChatAudience;
  orderId: number;
  orderNumber: string | number;
};

function errorMessage(error: unknown) {
  if (!(error instanceof ChatApiError)) return 'Connection problem. Please try again.';
  if (error.status === 401 || error.code === 'gfvw_auth_required') return 'Your session has expired. Please sign in again.';
  if (error.status === 404 || error.code === 'gfvw_chat_not_found') return 'Chat is unavailable for this order.';
  if (error.status === 429 || error.code === 'gfvw_chat_rate_limited') return 'Too many requests. Please wait and try again.';
  if (error.status === 503 || error.code === 'gfvw_chat_unavailable') return 'Chat is temporarily unavailable.';
  return 'Connection problem. Please try again.';
}

export function OrderChatAction({ audience, orderId, orderNumber }: OrderChatActionProps) {
  const { token } = useAuth();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const label = audience === 'seller' ? 'Write to seller' : 'Write to buyer';
  const orderLabel = String(orderNumber).trim() || String(orderId);

  const openChat = async () => {
    if (pending) return;
    if (!Number.isInteger(orderId) || orderId < 1) {
      setError('Chat is unavailable for this order.');
      return;
    }
    setPending(true);
    setError(null);
    try {
      const conversation = await openOrderChat(token, orderId);
      if (!Number.isInteger(conversation.id) || conversation.id < 1) {
        throw new ChatApiError(502, 'invalid_chat_response');
      }
      router.push(`/account/chats/${conversation.id}` as never);
    } catch (cause: unknown) {
      setError(errorMessage(cause));
    } finally {
      setPending(false);
    }
  };

  return (
    <View style={styles.wrap}>
      <Pressable
        accessibilityLabel={`${label} about order ${orderLabel}`}
        accessibilityRole="button"
        accessibilityState={{ busy: pending, disabled: pending }}
        disabled={pending}
        onPress={() => void openChat()}
        style={({ pressed }) => [styles.button, pending && styles.pending, pressed && !pending && styles.pressed]}>
        <Ionicons color={colors.primaryDark} name="chatbubble-ellipses-outline" size={17} />
        <Text style={styles.buttonText}>{pending ? 'Opening chat…' : label}</Text>
      </Pressable>
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignSelf: 'flex-start', marginTop: spacing.md, maxWidth: '100%' },
  button: { alignItems: 'center', borderColor: colors.primary, borderRadius: radius.pill, borderWidth: 1, flexDirection: 'row', gap: spacing.xs, justifyContent: 'center', minHeight: layout.minTouchTarget, paddingHorizontal: spacing.md },
  buttonText: { ...typography.label, color: colors.primaryDark },
  pending: { opacity: 0.6 },
  error: { ...typography.caption, color: colors.danger, marginTop: spacing.xs },
  pressed: { opacity: 0.74 },
});
