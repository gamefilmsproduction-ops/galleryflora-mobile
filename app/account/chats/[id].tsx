import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Modal, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { AccountRouteShell } from '@/src/components/account/AccountRouteShell';
import { ChatApiError, chatErrorMessage, createClientNonce, listChats, listMessages, markChatRead, prepareChatImage, privateChatAttachmentUrl, sendImageMessage, sendMessage, type ChatAttachment, type ChatConversation, type ChatMessage } from '@/src/features/chat/api';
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

function imageFrame(attachment: ChatAttachment) {
  const sourceWidth = attachment.width ?? 1;
  const sourceHeight = attachment.height ?? 1;
  const scale = Math.min(232 / sourceWidth, 260 / sourceHeight);
  return { height: Math.max(1, Math.round(sourceHeight * scale)), width: Math.max(1, Math.round(sourceWidth * scale)) };
}

function PrivateChatImage({ attachment, conversationId, token }: { attachment: ChatAttachment; conversationId: number; token: string }) {
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [previewVisible, setPreviewVisible] = useState(false);
  const frame = imageFrame(attachment);
  const source = {
    headers: { Authorization: `Bearer ${token}` },
    height: attachment.height,
    uri: privateChatAttachmentUrl(conversationId, attachment.id),
    width: attachment.width,
  };

  return (
    <>
      <Pressable accessibilityLabel="Open chat image" accessibilityRole="imagebutton" disabled={failed} onPress={() => setPreviewVisible(true)} style={[styles.imageFrame, frame]}>
        <Image
          accessibilityLabel="Private chat image"
          cachePolicy="none"
          contentFit="cover"
          onError={() => { setFailed(true); setLoading(false); }}
          onLoad={() => setLoading(false)}
          onLoadStart={() => { setFailed(false); setLoading(true); }}
          source={source}
          style={styles.chatImage}
          transition={150}
        />
        {loading ? <View style={styles.imageState}><ActivityIndicator color={colors.primary} /><Text style={styles.imageStateText}>Loading image…</Text></View> : null}
        {failed ? <View style={styles.imageState}><Ionicons color={colors.mutedText} name="image-outline" size={24} /><Text style={styles.imageStateText}>Image unavailable</Text></View> : null}
      </Pressable>
      <Modal animationType="fade" onRequestClose={() => setPreviewVisible(false)} transparent visible={previewVisible}>
        <View style={styles.previewBackdrop}>
          <Pressable accessibilityLabel="Close image preview" accessibilityRole="button" onPress={() => setPreviewVisible(false)} style={styles.previewClose}>
            <Ionicons color={colors.surface} name="close" size={26} />
          </Pressable>
          <Image accessibilityLabel="Private chat image preview" cachePolicy="none" contentFit="contain" source={source} style={styles.previewImage} />
        </View>
      </Modal>
    </>
  );
}

function MessageBubble({ conversationId, message, token }: { conversationId: number; message: ChatMessage; token: string }) {
  return (
    <View style={[styles.messageRow, message.is_mine ? styles.messageRowMine : styles.messageRowOther]}>
      <View style={[styles.bubble, message.is_mine ? styles.bubbleMine : styles.bubbleOther]}>
        {message.attachments.map((attachment) => <PrivateChatImage attachment={attachment} conversationId={conversationId} key={attachment.id} token={token} />)}
        {message.body.trim() ? <Text selectable style={[styles.messageText, message.attachments.length > 0 && styles.messageCaption, message.is_mine && styles.messageTextMine]}>{message.body}</Text> : null}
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
  const [pickingImage, setPickingImage] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [imageError, setImageError] = useState<string | null>(null);
  const pendingNonce = useRef<string | null>(null);
  const pendingText = useRef<string | null>(null);
  const imageActionLocked = useRef(false);
  const readCursor = useRef(0);
  const imageBusy = pickingImage || uploadingImage;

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
    if (!token || sending || imageBusy || !text.trim()) return;
    const body = text;
    if (pendingText.current && pendingText.current !== body) pendingNonce.current = null;
    const nonce = pendingNonce.current ?? createClientNonce();
    pendingNonce.current = nonce;
    pendingText.current = body;
    setSending(true);
    setImageError(null);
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

  const selectAndSendImage = async () => {
    if (!token || sending || imageActionLocked.current) return;
    imageActionLocked.current = true;
    setImageError(null);
    setPickingImage(true);
    try {
      if (Platform.OS !== 'web') {
        const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (!permission.granted) {
          setImageError('Allow GalleryFlora to access your photos, then try again.');
          return;
        }
      }
      const result = await ImagePicker.launchImageLibraryAsync({ allowsMultipleSelection: false, mediaTypes: ['images'], quality: 1 });
      if (result.canceled) return;
      const asset = result.assets[0];
      if (!asset) throw new ChatApiError(400, 'gfvw_invalid_image');
      const image = await prepareChatImage({
        file: asset.file,
        fileName: asset.fileName,
        fileSize: asset.fileSize,
        height: asset.height,
        mimeType: asset.mimeType,
        uri: asset.uri,
        width: asset.width,
      });
      setPickingImage(false);
      setUploadingImage(true);
      const caption = text;
      const nonce = createClientNonce();
      const message = await sendImageMessage(token, conversationId, image, caption, nonce);
      setMessages((current) => mergeMessages(current, [message]));
      setText('');
      setError(null);
    } catch (value) {
      setImageError(chatErrorMessage(value));
    } finally {
      setPickingImage(false);
      setUploadingImage(false);
      imageActionLocked.current = false;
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
      {status === 'ready' && token ? messages.map((message) => <MessageBubble conversationId={conversationId} key={message.id} message={message} token={token} />) : null}
      {error && status === 'ready' ? <Text style={styles.inlineError}>{chatErrorMessage(error)}</Text> : null}
      {imageError ? <Text accessibilityLiveRegion="polite" style={styles.inlineError}>{imageError}</Text> : null}
      <View style={styles.composer}>
        <TextInput accessibilityLabel="Message text or image caption" editable={!sending && !imageBusy} maxLength={4000} multiline onChangeText={setText} placeholder="Write a message" placeholderTextColor={colors.mutedText} style={styles.input} value={text} />
        <View style={styles.composerActions}>
          <Pressable accessibilityLabel="Choose an image from photo library" accessibilityRole="button" disabled={sending || imageBusy} onPress={() => void selectAndSendImage()} style={[styles.imageButton, (sending || imageBusy) && styles.sendDisabled]}>
            {imageBusy ? <ActivityIndicator color={colors.primaryDark} size="small" /> : <Ionicons color={colors.primaryDark} name="image-outline" size={21} />}
            <Text style={styles.imageButtonText}>{pickingImage ? 'Selecting…' : uploadingImage ? 'Uploading…' : 'Photo'}</Text>
          </Pressable>
          <Pressable accessibilityLabel="Send message" accessibilityRole="button" disabled={sending || imageBusy || !text.trim()} onPress={() => void submit()} style={[styles.send, (sending || imageBusy || !text.trim()) && styles.sendDisabled]}>
            <Text style={styles.sendText}>{sending ? 'Sending…' : 'Send'}</Text>
          </Pressable>
        </View>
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
  imageFrame: { backgroundColor: colors.background, borderRadius: radius.md, overflow: 'hidden' },
  chatImage: { height: '100%', width: '100%' },
  imageState: { alignItems: 'center', backgroundColor: colors.background, bottom: 0, gap: spacing.xs, justifyContent: 'center', left: 0, position: 'absolute', right: 0, top: 0 },
  imageStateText: { ...typography.caption, color: colors.mutedText },
  previewBackdrop: { alignItems: 'center', backgroundColor: 'rgba(0, 0, 0, 0.94)', flex: 1, justifyContent: 'center', padding: spacing.lg },
  previewClose: { alignItems: 'center', justifyContent: 'center', minHeight: layout.minTouchTarget, minWidth: layout.minTouchTarget, position: 'absolute', right: spacing.md, top: spacing.xl, zIndex: 1 },
  previewImage: { height: '82%', width: '100%' },
  messageText: { ...typography.body, color: colors.text },
  messageTextMine: { color: colors.surface },
  messageCaption: { marginTop: spacing.sm },
  messageTime: { ...typography.caption, color: colors.mutedText, marginTop: spacing.xs },
  messageTimeMine: { color: colors.onDarkMuted },
  inlineError: { ...typography.caption, color: colors.danger, marginTop: spacing.sm },
  composer: { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radius.lg, borderWidth: 1, gap: spacing.sm, marginTop: spacing.lg, padding: spacing.sm },
  input: { ...typography.body, color: colors.text, minHeight: 80, padding: spacing.sm, textAlignVertical: 'top' },
  composerActions: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between' },
  imageButton: { alignItems: 'center', borderColor: colors.border, borderRadius: radius.pill, borderWidth: 1, flexDirection: 'row', gap: spacing.xs, justifyContent: 'center', minHeight: layout.minTouchTarget, paddingHorizontal: spacing.md },
  imageButtonText: { ...typography.label, color: colors.primaryDark },
  send: { alignItems: 'center', alignSelf: 'flex-end', backgroundColor: colors.primary, borderRadius: radius.pill, justifyContent: 'center', minHeight: layout.minTouchTarget, paddingHorizontal: spacing.lg },
  sendDisabled: { opacity: 0.5 },
  sendText: { ...typography.label, color: colors.surface },
});
