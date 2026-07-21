import { Platform, type TextStyle, type ViewStyle } from 'react-native';

export const colors = {
  primary: '#10B866',
  primaryDark: '#078B4B',
  accent: '#FF746B',
  background: '#F6F8F7',
  surface: '#FFFFFF',
  text: '#17201C',
  mutedText: '#6B756F',
  border: '#E5EBE7',
  mint: '#B9F2D4',
  primarySoft: '#E8F8F0',
  accentSoft: '#FFF0EE',
  danger: '#C43D35',
  dangerSoft: '#FFF1F0',
  onDarkMuted: '#D7EEE1',
  surfaceMuted: '#F0F4F2',
  overlay: 'rgba(10, 37, 25, 0.48)',
  shadow: '#14271E',
  star: '#F3A847',
  surfaceOverlay: 'rgba(255,255,255,0.94)',
  primarySoftOverlay: 'rgba(232,248,240,0.95)',
  dangerSoftOverlay: 'rgba(255,240,238,0.96)',
  skeleton: '#DCE9E2',
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
  xxxl: 48,
} as const;

export const radius = {
  sm: 8,
  md: 12,
  lg: 18,
  xl: 26,
  pill: 999,
} as const;

export const fontFamily = Platform.select({
  ios: 'System',
  android: 'sans-serif',
  web: 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
  default: undefined,
});

export const typography: Record<'display' | 'h1' | 'h2' | 'body' | 'label' | 'caption', TextStyle> = {
  display: { fontFamily, fontSize: 34, lineHeight: 40, fontWeight: '800', letterSpacing: -0.8 },
  h1: { fontFamily, fontSize: 28, lineHeight: 34, fontWeight: '800', letterSpacing: -0.4 },
  h2: { fontFamily, fontSize: 21, lineHeight: 27, fontWeight: '700', letterSpacing: -0.2 },
  body: { fontFamily, fontSize: 16, lineHeight: 24, fontWeight: '400' },
  label: { fontFamily, fontSize: 14, lineHeight: 20, fontWeight: '700' },
  caption: { fontFamily, fontSize: 12, lineHeight: 16, fontWeight: '500' },
};

export const shadows: Record<'card' | 'tabBar', ViewStyle> = {
  card: Platform.select({
    web: { boxShadow: '0 10px 30px rgba(23, 32, 28, 0.08)' },
    default: { shadowColor: colors.shadow, shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.08, shadowRadius: 16, elevation: 3 },
  }) as ViewStyle,
  tabBar: Platform.select({
    web: { boxShadow: '0 -6px 24px rgba(23, 32, 28, 0.06)' },
    default: { shadowColor: colors.shadow, shadowOffset: { width: 0, height: -4 }, shadowOpacity: 0.06, shadowRadius: 12, elevation: 8 },
  }) as ViewStyle,
};

export const breakpoints = {
  phone: 0,
  tablet: 768,
  desktop: 1100,
} as const;

export const layout = {
  maxContentWidth: 1280,
  screenGutter: spacing.lg,
  minTouchTarget: 44,
} as const;
