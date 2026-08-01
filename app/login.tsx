import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { AppHeader } from '@/src/components/AppHeader';
import { Screen } from '@/src/components/Screen';
import { authErrorMessage } from '@/src/auth';
import { colors, layout, radius, spacing, typography } from '@/src/constants/theme';
import { useAuth } from '@/src/context/AuthContext';

export default function LoginScreen() {
  const { isAuthenticated, isLoading, signIn, sessionError } = useAuth();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isLoading && isAuthenticated) router.replace('/account' as never);
  }, [isAuthenticated, isLoading]);

  if (!isLoading && isAuthenticated) return <Screen><View style={styles.redirecting}><ActivityIndicator color={colors.primaryDark} /></View></Screen>;

  const submit = async () => {
    setError(null);
    if (!username.trim() || !password) {
      setError('Enter your username or email and password.');
      return;
    }
    try {
      await signIn(username, password);
      router.replace('/account' as never);
    } catch (signInError) {
      setError(authErrorMessage(signInError));
    }
  };

  return (
    <Screen>
      <AppHeader />
      <View style={styles.content}>
        <Text style={styles.eyebrow}>GALLERYFLORA ACCOUNT</Text>
        <Text style={styles.title}>Sign in to your account</Text>
        <Text style={styles.subtitle}>Use your existing GalleryFlora website credentials.</Text>
        <View style={styles.form}>
          <Text style={styles.label}>Email or username</Text>
          <TextInput
            autoCapitalize="none"
            autoComplete="username"
            autoCorrect={false}
            onChangeText={setUsername}
            placeholder="Email or username"
            placeholderTextColor={colors.mutedText}
            style={styles.input}
            textContentType="username"
            value={username}
          />
          <Text style={styles.label}>Password</Text>
          <View style={styles.passwordWrap}>
            <TextInput
              autoCapitalize="none"
              autoComplete="password"
              onChangeText={setPassword}
              placeholder="Password"
              placeholderTextColor={colors.mutedText}
              secureTextEntry={!passwordVisible}
              style={styles.passwordInput}
              textContentType="password"
              value={password}
            />
            <Pressable accessibilityLabel={passwordVisible ? 'Hide password' : 'Show password'} accessibilityRole="button" hitSlop={8} onPress={() => setPasswordVisible((visible) => !visible)} style={styles.eyeButton}>
              <Ionicons color={colors.mutedText} name={passwordVisible ? 'eye-off-outline' : 'eye-outline'} size={20} />
            </Pressable>
          </View>
          {error || sessionError ? <Text style={styles.error}>{error ?? sessionError}</Text> : null}
          <Pressable accessibilityRole="button" disabled={isLoading} onPress={submit} style={({ pressed }) => [styles.submit, pressed && styles.pressed, isLoading && styles.disabled]}>
            {isLoading ? <ActivityIndicator color={colors.surface} /> : <Text style={styles.submitText}>Sign in</Text>}
          </Pressable>
        </View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { paddingBottom: spacing.xxxl },
  redirecting: { alignItems: 'center', flex: 1, justifyContent: 'center' },
  eyebrow: { ...typography.caption, color: colors.primaryDark, fontWeight: '800', letterSpacing: 1.1, marginTop: spacing.xl },
  title: { ...typography.h1, color: colors.text, marginTop: spacing.xs },
  subtitle: { ...typography.body, color: colors.mutedText, marginTop: spacing.sm },
  form: { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radius.lg, borderWidth: 1, marginTop: spacing.xl, padding: spacing.lg },
  label: { ...typography.label, color: colors.text, marginBottom: spacing.xs, marginTop: spacing.md },
  input: { ...typography.body, backgroundColor: colors.background, borderColor: colors.border, borderRadius: radius.md, borderWidth: 1, color: colors.text, minHeight: layout.minTouchTarget, paddingHorizontal: spacing.md },
  passwordWrap: { alignItems: 'center', backgroundColor: colors.background, borderColor: colors.border, borderRadius: radius.md, borderWidth: 1, flexDirection: 'row' },
  passwordInput: { ...typography.body, color: colors.text, flex: 1, minHeight: layout.minTouchTarget, paddingHorizontal: spacing.md },
  eyeButton: { alignItems: 'center', justifyContent: 'center', minHeight: layout.minTouchTarget, paddingHorizontal: spacing.md },
  error: { ...typography.caption, color: colors.danger, marginTop: spacing.md },
  submit: { alignItems: 'center', backgroundColor: colors.primary, borderRadius: radius.pill, justifyContent: 'center', marginTop: spacing.xl, minHeight: layout.minTouchTarget },
  submitText: { ...typography.label, color: colors.surface },
  pressed: { opacity: 0.8, transform: [{ scale: 0.98 }] },
  disabled: { opacity: 0.6 },
});
