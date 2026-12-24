import { useState } from 'react';
import { Alert, Linking } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import ChevronRight from 'lucide-react-native/icons/chevron-right';
import { api, ORIGIN } from '../api';
import { useAccount } from '../session';
import { useColors } from '../theme';
import { Button, Card, Field, FormScreen, Notice, Row, Screen, Text, useSave } from '../ui';

export function MoreScreen() {
  const { navigate } = useNavigation();
  const { user, signOut } = useAccount();
  const [leaving, setLeaving] = useState(false);
  const chevron = <ChevronRight size={20} color={useColors().textMuted} />;

  return (
    <Screen title="More" refreshing={false} onRefresh={() => {}}>
      <Card>
        <Row first title={user.displayName} detail={user.email} />
      </Card>
      <Card>
        <Row
          first
          title="Auto tracking"
          detail="Save payments from bank messages"
          right={chevron}
          onPress={() => navigate('AutoTracking')}
        />
        <Row
          title="Privacy notice"
          right={chevron}
          onPress={() => void Linking.openURL(`${ORIGIN}/legal/privacy`)}
        />
        <Row
          title="Terms"
          right={chevron}
          onPress={() => void Linking.openURL(`${ORIGIN}/legal/terms`)}
        />
        <Row title="Delete account" right={chevron} onPress={() => navigate('DeleteAccount')} />
      </Card>
      <Button
        kind="secondary"
        label="Sign out"
        busy={leaving}
        onPress={() =>
          Alert.alert(
            'Sign out?',
            'Auto tracking stops on this phone until you turn it on again.',
            [
              { text: 'Stay', style: 'cancel' },
              {
                text: 'Sign out',
                onPress: () => {
                  setLeaving(true);
                  void signOut();
                },
              },
            ],
          )
        }
      />
      <Text size="small" tone="textMuted">
        Bank statements, bill scanning, budgets, notes and rules are on the website for now. Same
        account, same data.
      </Text>
    </Screen>
  );
}

export function DeleteAccountScreen() {
  const { forget } = useAccount();
  const [password, setPassword] = useState('');
  const form = useSave();

  return (
    <FormScreen>
      {form.message() && <Notice>{form.message()}</Notice>}
      <Text>
        This deletes your account and everything in it: payments, tasks, trades, all of it. It
        cannot be undone.
      </Text>
      <Field
        label="Your password"
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        autoCapitalize="none"
        autoComplete="current-password"
      />
      <Button
        kind="danger"
        label="Delete my account for good"
        busy={form.busy}
        onPress={() =>
          form.save(async () => {
            await api('DELETE', 'account', { password });
            forget();
          })
        }
      />
    </FormScreen>
  );
}
