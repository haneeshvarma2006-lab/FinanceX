import { useState } from 'react';
import { ActivityIndicator, Alert, Linking, Platform, View } from 'react-native';
import { useIsFocused, useNavigation } from '@react-navigation/native';
import ArrowUpRight from 'lucide-react-native/icons/arrow-up-right';
import BellRing from 'lucide-react-native/icons/bell-ring';
import ChevronRight from 'lucide-react-native/icons/chevron-right';
import FileText from 'lucide-react-native/icons/file-text';
import Globe from 'lucide-react-native/icons/globe';
import Info from 'lucide-react-native/icons/info';
import LockKeyhole from 'lucide-react-native/icons/lock-keyhole';
import LogOut from 'lucide-react-native/icons/log-out';
import NotebookPen from 'lucide-react-native/icons/notebook-pen';
import ShieldCheck from 'lucide-react-native/icons/shield-check';
import Trash2 from 'lucide-react-native/icons/trash-2';
import config from '../../app.config';
import { alerts } from '../alerts';
import { api, ORIGIN } from '../api';
import { Tile } from '../art';
import { lock } from '../lock';
import { Rise } from '../motion';
import { useAccount } from '../session';
import { useColors } from '../theme';
import { Button, Card, Field, FormScreen, Notice, Row, Screen, Text, useSave } from '../ui';

const initials = (name: string) => {
  const words = name.trim().split(/\s+/);
  return [words[0], words.length > 1 ? words.at(-1) : '']
    .map((word) => [...(word ?? '')][0] ?? '')
    .join('')
    .toUpperCase();
};

function Pill({ lit, children }: { lit: boolean; children: string }) {
  const colors = useColors();
  return (
    <View
      style={{
        paddingHorizontal: 11,
        paddingVertical: 5,
        borderRadius: 14,
        backgroundColor: lit ? colors.accentBrand : colors.surfaceOverlay,
      }}
    >
      <Text
        size="small"
        weight="semibold"
        style={{ color: lit ? colors.accentContrast : colors.textSecondary }}
      >
        {children}
      </Text>
    </View>
  );
}

export function MoreScreen() {
  const { navigate } = useNavigation();
  const { user, signOut } = useAccount();
  const [leaving, setLeaving] = useState(false);
  const [locks, setLocks] = useState(lock.isOn);
  const colors = useColors();
  // Auto tracking is switched on another page, so its state is read again on the way back.
  useIsFocused();
  const tracking = !alerts
    ? null
    : !alerts.running()
      ? 'Off'
      : alerts.allowed()
        ? 'On'
        : 'One more step';
  const chevron = <ChevronRight size={20} color={colors.textMuted} />;
  const outside = <ArrowUpRight size={20} color={colors.textMuted} />;
  const lit = tracking === 'On';

  return (
    <Screen
      title="More"
      hero={
        <Rise style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
          <View
            aria-hidden
            style={{
              width: 68,
              height: 68,
              borderRadius: 34,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: colors.slabInk,
            }}
          >
            <Text
              weight="bold"
              maxFontSizeMultiplier={1.2}
              style={{ fontSize: 25, lineHeight: 32, color: colors.slab }}
            >
              {initials(user.displayName)}
            </Text>
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <Text
              weight="bold"
              tone="slabInk"
              numberOfLines={2}
              style={{ fontSize: 24, lineHeight: 30, letterSpacing: -0.5 }}
            >
              {user.displayName}
            </Text>
            <Text size="small" tone="slabInk" numberOfLines={1} style={{ opacity: 0.85 }}>
              {user.email}
            </Text>
          </View>
        </Rise>
      }
    >
      <Card>
        <Row
          first
          left={<Tile icon={NotebookPen} />}
          title="Notes"
          detail="Write anything down"
          right={chevron}
          onPress={() => navigate('Notes')}
        />
        <Row
          left={<Tile icon={BellRing} />}
          title="Auto tracking"
          detail={
            tracking
              ? 'Save payments by itself'
              : Platform.OS === 'ios'
                ? 'Not possible on an iPhone'
                : 'Share a bank message to save it'
          }
          right={
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              {tracking && <Pill lit={lit}>{tracking}</Pill>}
              {chevron}
            </View>
          }
          onPress={() => navigate('AutoTracking')}
        />
        <Row
          left={<Tile icon={Globe} />}
          title="Open the website"
          detail="Rules and security settings are there. Same account, same data."
          right={outside}
          onPress={() => void Linking.openURL(ORIGIN)}
        />
      </Card>

      <Card order={1} title="Account">
        <Row
          first
          left={<Tile icon={LockKeyhole} />}
          title="App lock"
          detail="Ask for your fingerprint or phone PIN"
          right={<Pill lit={locks}>{locks ? 'On' : 'Off'}</Pill>}
          onPress={() => void lock.toggle().then(setLocks)}
        />
        <Row
          left={<Tile icon={LogOut} />}
          title="Sign out"
          right={leaving && <ActivityIndicator color={colors.accentBrand} />}
          onPress={
            leaving
              ? undefined
              : () =>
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
        <Row
          left={<Tile icon={Trash2} tone="negative" soft="negativeSoft" />}
          title="Delete account"
          right={chevron}
          onPress={() => navigate('DeleteAccount')}
        />
      </Card>

      <Card order={2} title="About">
        <Row
          first
          left={<Tile icon={ShieldCheck} />}
          title="Privacy notice"
          right={outside}
          onPress={() => void Linking.openURL(`${ORIGIN}/legal/privacy`)}
        />
        <Row
          left={<Tile icon={FileText} />}
          title="Terms"
          right={outside}
          onPress={() => void Linking.openURL(`${ORIGIN}/legal/terms`)}
        />
        <Row
          left={<Tile icon={Info} />}
          title="Version"
          right={<Text tone="textMuted">{config.version}</Text>}
        />
      </Card>
    </Screen>
  );
}

export function DeleteAccountScreen() {
  const { forget } = useAccount();
  const [password, setPassword] = useState('');
  const form = useSave();
  const remove = () =>
    void form.save(async () => {
      await api('DELETE', 'account', { password });
      forget();
    });

  return (
    <FormScreen
      footer={
        <Button
          kind="danger"
          label="Delete my account for good"
          busy={form.busy}
          onPress={() =>
            // Someone who only uses Google has no password to stop a slip of the finger.
            password
              ? remove()
              : Alert.alert('Delete everything?', 'This cannot be undone.', [
                  { text: 'Keep my account', style: 'cancel' },
                  { text: 'Delete', style: 'destructive', onPress: remove },
                ])
          }
        />
      }
    >
      {form.message() && <Notice>{form.message()}</Notice>}
      <Rise style={{ gap: 12, paddingTop: 8 }}>
        <Tile icon={Trash2} tone="negative" soft="negativeSoft" size={64} />
        <Text size="title" weight="bold" accessibilityRole="header" style={{ marginTop: 8 }}>
          This cannot be undone
        </Text>
        <Text tone="textSecondary">
          Your account and everything in it will be deleted: payments, tasks, trades, all of it.
        </Text>
      </Rise>
      <Rise order={1}>
        <Field
          label="Your password"
          value={password}
          onChangeText={setPassword}
          secureTextEntry
          autoCapitalize="none"
          autoComplete="current-password"
          hint="Leave this empty if you only sign in with Google."
        />
      </Rise>
    </FormScreen>
  );
}
