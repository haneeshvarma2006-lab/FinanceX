import { use, useState } from 'react';
import { KeyboardAvoidingView, Linking, Platform, Pressable, ScrollView, View } from 'react-native';
import Check from 'lucide-react-native/icons/check';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { api, ApiError, ORIGIN, type Session } from '../api';
import { toIsoDate, typedDate } from '../format';
import { SessionContext } from '../session';
import { useColors } from '../theme';
import { Button, Field, Notice, Text, useSave } from '../ui';

export function AuthScreen() {
  const { signIn } = use(SessionContext)!;
  const colors = useColors();
  const { top, bottom } = useSafeAreaInsets();
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [born, setBorn] = useState('');
  const [agreed, setAgreed] = useState(false);
  const form = useSave();
  const message = form.message('displayName', 'email', 'password', 'dateOfBirth');

  const submit = () =>
    form.save(async () => {
      if (creating && !agreed) {
        throw new ApiError('Please accept the terms and privacy notice to continue');
      }
      const deviceName = Platform.OS === 'ios' ? 'iPhone app' : 'Android app';
      await signIn(
        creating
          ? await api<Session>('POST', 'auth/sign-up', {
              displayName: name,
              email,
              password,
              dateOfBirth: toIsoDate(born),
              acceptedTerms: agreed,
              timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
              deviceName,
            })
          : await api<Session>('POST', 'auth/session', { email, password, deviceName }),
      );
    });

  return (
    <KeyboardAvoidingView
      behavior="padding"
      style={{ flex: 1, backgroundColor: colors.surfaceSunken }}
    >
      <ScrollView
        contentContainerStyle={{
          flexGrow: 1,
          paddingTop: top + 48,
          paddingBottom: bottom + 24,
          paddingHorizontal: 24,
          gap: 18,
        }}
        keyboardShouldPersistTaps="handled"
      >
        <View style={{ gap: 6, marginBottom: 10 }}>
          <Text weight="semibold" tone="accentBrand">
            Nested Flow
          </Text>
          <Text size="title" weight="bold" accessibilityRole="header">
            {creating ? 'Create your account' : 'Your money, tasks and trades in one place'}
          </Text>
        </View>

        {message && <Notice>{message}</Notice>}
        {creating && (
          <Field
            label="Name"
            value={name}
            onChangeText={setName}
            autoComplete="name"
            error={form.at('displayName')}
          />
        )}
        <Field
          label="Email"
          value={email}
          onChangeText={setEmail}
          autoComplete="email"
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
          error={form.at('email')}
        />
        <Field
          label="Password"
          value={password}
          onChangeText={setPassword}
          autoComplete={creating ? 'new-password' : 'current-password'}
          autoCapitalize="none"
          secureTextEntry
          error={form.at('password')}
        />
        {creating && (
          <>
            <Field
              label="Date of birth"
              value={born}
              onChangeText={(text) => setBorn(typedDate(text))}
              keyboardType="number-pad"
              placeholder="DD/MM/YYYY"
              hint="Nested Flow is for people aged 18 and over."
              error={form.at('dateOfBirth')}
            />
            <Pressable
              onPress={() => setAgreed(!agreed)}
              accessibilityRole="checkbox"
              accessibilityLabel="I accept the terms and privacy notice"
              accessibilityState={{ checked: agreed }}
              style={{ flexDirection: 'row', gap: 12, alignItems: 'center', minHeight: 48 }}
            >
              <View
                style={{
                  width: 24,
                  height: 24,
                  borderRadius: 6,
                  borderWidth: 1.5,
                  alignItems: 'center',
                  justifyContent: 'center',
                  borderColor: agreed ? colors.accentBrand : colors.borderStrong,
                  backgroundColor: agreed ? colors.accentBrand : colors.surfaceRaised,
                }}
              >
                {agreed && <Check size={16} color={colors.accentContrast} strokeWidth={3} />}
              </View>
              <Text size="small" style={{ flex: 1 }}>
                I accept the{' '}
                <Text
                  size="small"
                  weight="semibold"
                  tone="accentBrand"
                  onPress={() => void Linking.openURL(`${ORIGIN}/legal/terms`)}
                >
                  terms
                </Text>{' '}
                and{' '}
                <Text
                  size="small"
                  weight="semibold"
                  tone="accentBrand"
                  onPress={() => void Linking.openURL(`${ORIGIN}/legal/privacy`)}
                >
                  privacy notice
                </Text>
              </Text>
            </Pressable>
          </>
        )}
        <Button label={creating ? 'Create account' : 'Sign in'} onPress={submit} busy={form.busy} />
        <Button
          kind="link"
          label={creating ? 'I already have an account' : 'Create an account'}
          onPress={() => {
            setCreating(!creating);
            form.fail(null);
          }}
        />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
