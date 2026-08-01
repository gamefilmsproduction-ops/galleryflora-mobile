import { DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

import { colors, fontFamily } from '@/src/constants/theme';
import { AuthProvider } from '@/src/context/AuthContext';
import { CartProvider } from '@/src/context/CartContext';
import { FavoritesProvider } from '@/src/context/FavoritesContext';
import { LanguageProvider, useI18n } from '@/src/i18n';

const navigationTheme = {
  ...DefaultTheme,
  dark: false,
  colors: {
    ...DefaultTheme.colors,
    primary: colors.primary,
    background: colors.background,
    card: colors.surface,
    text: colors.text,
    border: colors.border,
    notification: colors.accent,
  },
};

export { ErrorBoundary } from 'expo-router';

export const unstable_settings = {
  initialRouteName: '(tabs)',
};

function RootContent() {
  const { t } = useI18n();
  return (
    <AuthProvider>
      <FavoritesProvider>
        <CartProvider>
          <ThemeProvider value={navigationTheme}>
            <StatusBar style="dark" />
            <Stack
              screenOptions={{
                contentStyle: { backgroundColor: colors.background },
                headerBackButtonDisplayMode: 'minimal',
                headerShadowVisible: false,
                headerStyle: { backgroundColor: colors.surface },
                headerTintColor: colors.text,
                headerTitleStyle: { fontFamily, fontWeight: '700' },
              }}>
              <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
              <Stack.Screen name="cart" options={{ title: t('nav.cart') }} />
              <Stack.Screen name="search" options={{ title: t('nav.search') }} />
              <Stack.Screen name="product/[id]" options={{ title: t('nav.product') }} />
              <Stack.Screen name="login" options={{ title: 'Sign in' }} />
              <Stack.Screen name="account" options={{ title: 'Account' }} />
              <Stack.Screen name="+not-found" options={{ title: t('nav.notFound') }} />
            </Stack>
          </ThemeProvider>
        </CartProvider>
      </FavoritesProvider>
    </AuthProvider>
  );
}

export default function RootLayout() {
  return <LanguageProvider><RootContent /></LanguageProvider>;
}
