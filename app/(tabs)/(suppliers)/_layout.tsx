import { Stack } from 'expo-router';

export const unstable_settings = {
  initialRouteName: 'suppliers',
};

export default function SuppliersStackLayout() {
  return <Stack screenOptions={{ headerShown: false }} />;
}
