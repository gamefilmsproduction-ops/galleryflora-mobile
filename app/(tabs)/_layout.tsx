import { Ionicons } from '@expo/vector-icons';
import { Tabs } from 'expo-router';
import type { ComponentProps } from 'react';
import { Platform, StyleSheet, View } from 'react-native';

import { FloatingCartButton } from '@/src/components/FloatingCartButton';
import { colors, shadows, typography } from '@/src/constants/theme';
import { useI18n } from '@/src/i18n';

type IconName = ComponentProps<typeof Ionicons>['name'];

const icons: Record<string, { active: IconName; inactive: IconName }> = {
  index: { active: 'home', inactive: 'home-outline' },
  catalog: { active: 'grid', inactive: 'grid-outline' },
  '(suppliers)': { active: 'storefront', inactive: 'storefront-outline' },
  favorites: { active: 'heart', inactive: 'heart-outline' },
  profile: { active: 'person', inactive: 'person-outline' },
};

export default function TabLayout() {
  const { t } = useI18n();
  return (
    <View style={styles.root}>
      <Tabs
        screenOptions={({ route }) => ({
          headerShown: false,
          sceneStyle: { backgroundColor: colors.background },
          tabBarActiveTintColor: colors.primaryDark,
          tabBarInactiveTintColor: colors.mutedText,
          tabBarHideOnKeyboard: true,
          tabBarLabelStyle: {
            ...typography.caption,
            fontWeight: '600',
            marginTop: 2,
          },
          tabBarStyle: {
            backgroundColor: colors.surface,
            borderTopColor: colors.border,
            minHeight: Platform.select({ ios: 78, default: 66 }),
            paddingTop: 8,
            ...shadows.tabBar,
          },
          tabBarIcon: ({ color, focused, size }) => {
            const icon = icons[route.name] ?? icons.index;
            return <Ionicons color={color} name={focused ? icon.active : icon.inactive} size={size} />;
          },
        })}>
        <Tabs.Screen name="index" options={{ title: t('nav.home') }} />
        <Tabs.Screen name="catalog" options={{ title: t('nav.catalog') }} />
        <Tabs.Screen name="(suppliers)" options={{ href: '/suppliers', title: t('nav.suppliers') }} />
        <Tabs.Screen name="favorites" options={{ title: t('nav.favorites') }} />
        <Tabs.Screen name="profile" options={{ title: t('nav.profile') }} />
      </Tabs>
      <FloatingCartButton />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
});
