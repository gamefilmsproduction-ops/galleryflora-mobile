import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  Animated,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, breakpoints, layout, radius, shadows, spacing, typography } from '@/src/constants/theme';
import { useCart } from '@/src/context/CartContext';

const USE_NATIVE_DRIVER = Platform.OS !== 'web';

export function FloatingCartButton() {
  const { addFeedback, clearAddFeedback, itemCount } = useCart();
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [reduceMotion, setReduceMotion] = useState(true);
  const [cartScale] = useState(() => new Animated.Value(1));
  const [flyProgress] = useState(() => new Animated.Value(0));
  const [successProgress] = useState(() => new Animated.Value(0));
  const feedbackTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const visible = Platform.OS !== 'web' || width < breakpoints.tablet;
  const badgeLabel = itemCount > 99 ? '99+' : String(itemCount);

  useEffect(() => {
    let mounted = true;
    AccessibilityInfo.isReduceMotionEnabled().then((enabled) => {
      if (mounted) setReduceMotion(enabled);
    });
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduceMotion);
    return () => {
      mounted = false;
      subscription.remove();
    };
  }, []);

  useEffect(() => () => {
    if (feedbackTimerRef.current) clearTimeout(feedbackTimerRef.current);
    cartScale.stopAnimation();
    flyProgress.stopAnimation();
    successProgress.stopAnimation();
  }, [cartScale, flyProgress, successProgress]);

  useEffect(() => {
    if (!addFeedback) return undefined;
    if (feedbackTimerRef.current) clearTimeout(feedbackTimerRef.current);
    cartScale.stopAnimation();
    flyProgress.stopAnimation();
    successProgress.stopAnimation();

    if (reduceMotion) {
      cartScale.setValue(1);
      flyProgress.setValue(1);
      successProgress.setValue(1);
      feedbackTimerRef.current = setTimeout(() => {
        clearAddFeedback();
        feedbackTimerRef.current = null;
      }, 650);
      return () => undefined;
    }

    flyProgress.setValue(0);
    successProgress.setValue(0);
    Animated.parallel([
      Animated.timing(flyProgress, {
        duration: 560,
        easing: undefined,
        toValue: 1,
        useNativeDriver: USE_NATIVE_DRIVER,
      }),
      Animated.sequence([
        Animated.spring(cartScale, { damping: 10, stiffness: 300, toValue: 1.12, useNativeDriver: USE_NATIVE_DRIVER }),
        Animated.spring(cartScale, { damping: 14, stiffness: 220, toValue: 1, useNativeDriver: USE_NATIVE_DRIVER }),
      ]),
      Animated.sequence([
        Animated.timing(successProgress, { duration: 180, toValue: 1, useNativeDriver: USE_NATIVE_DRIVER }),
        Animated.delay(380),
        Animated.timing(successProgress, { duration: 220, toValue: 0, useNativeDriver: USE_NATIVE_DRIVER }),
      ]),
    ]).start();
    feedbackTimerRef.current = setTimeout(() => {
      clearAddFeedback();
      feedbackTimerRef.current = null;
    }, 900);
    return () => undefined;
  }, [addFeedback, cartScale, clearAddFeedback, flyProgress, reduceMotion, successProgress]);

  if (!visible) return null;

  const flyTranslateX = flyProgress.interpolate({ inputRange: [0, 0.72, 1], outputRange: [-78, -18, 0] });
  const flyTranslateY = flyProgress.interpolate({ inputRange: [0, 0.72, 1], outputRange: [52, 12, 0] });
  const flyScale = flyProgress.interpolate({ inputRange: [0, 0.72, 1], outputRange: [0.58, 0.42, 0.28] });
  const flyOpacity = flyProgress.interpolate({ inputRange: [0, 0.12, 0.78, 1], outputRange: [0, 1, 1, 0] });
  const successOpacity = successProgress.interpolate({ inputRange: [0, 0.35, 1], outputRange: [0, 1, 0] });
  const successTranslateY = successProgress.interpolate({ inputRange: [0, 1], outputRange: [5, -2] });

  return (
    <View style={[StyleSheet.absoluteFill, styles.overlay]}>
      <Animated.View
        style={[styles.flyImage, styles.pointerNone, { opacity: flyOpacity, transform: [{ translateX: flyTranslateX }, { translateY: flyTranslateY }, { scale: flyScale }] }]}
      >
        {addFeedback?.imageUrl ? <Image contentFit="cover" source={addFeedback.imageUrl} style={styles.flyImageContent} /> : <Ionicons color={colors.primaryDark} name="flower-outline" size={18} />}
      </Animated.View>
      <Animated.View style={[styles.buttonWrap, { bottom: Math.max(insets.bottom + 74, 78), transform: [{ scale: cartScale }] }]}>
        <Pressable
          accessibilityLabel={`Open cart, ${itemCount} item${itemCount === 1 ? '' : 's'}`}
          accessibilityRole="button"
          onPress={() => router.push('/cart')}
          style={({ pressed }) => [styles.button, pressed && styles.pressed]}>
          <Ionicons color={colors.surface} name="bag-handle-outline" size={23} />
          {itemCount ? (
            <View style={styles.badge}>
              <Text style={styles.badgeText}>{badgeLabel}</Text>
            </View>
          ) : null}
        </Pressable>
        <Animated.View style={[styles.success, styles.pointerNone, { opacity: successOpacity, transform: [{ translateY: successTranslateY }] }]}>
          <Text style={styles.successText}>+1</Text>
        </Animated.View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    pointerEvents: 'box-none',
  },
  pointerNone: {
    pointerEvents: 'none',
  },
  buttonWrap: {
    position: 'absolute',
    right: spacing.lg,
  },
  button: {
    alignItems: 'center',
    backgroundColor: colors.primaryDark,
    borderColor: colors.surface,
    borderRadius: radius.pill,
    borderWidth: 2,
    height: layout.minTouchTarget + 8,
    justifyContent: 'center',
    width: layout.minTouchTarget + 8,
    ...shadows.card,
  },
  badge: {
    alignItems: 'center',
    backgroundColor: colors.accent,
    borderColor: colors.surface,
    borderRadius: radius.pill,
    borderWidth: 2,
    height: 19,
    justifyContent: 'center',
    minWidth: 19,
    paddingHorizontal: 3,
    position: 'absolute',
    right: -3,
    top: -3,
  },
  badgeText: {
    ...typography.caption,
    color: colors.surface,
    fontSize: 9,
    fontWeight: '800',
    lineHeight: 11,
  },
  flyImage: {
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderColor: colors.primary,
    borderRadius: radius.md,
    borderWidth: 1,
    height: 36,
    justifyContent: 'center',
    position: 'absolute',
    right: spacing.lg + 8,
    top: '55%',
    width: 36,
    zIndex: 4,
    ...shadows.card,
  },
  flyImageContent: {
    borderRadius: radius.sm,
    height: '100%',
    width: '100%',
  },
  pressed: {
    opacity: 0.8,
  },
  success: {
    alignItems: 'center',
    position: 'absolute',
    right: 1,
    top: -22,
    width: 38,
  },
  successText: {
    ...typography.label,
    color: colors.primaryDark,
    fontSize: 13,
    fontWeight: '800',
  },
});
