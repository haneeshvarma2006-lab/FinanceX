import { useEffect, useState, type ReactNode } from 'react';
import { Alert, AppState, Linking, Platform, View } from 'react-native';
import BellOff from 'lucide-react-native/icons/bell-off';
import BellRing from 'lucide-react-native/icons/bell-ring';
import Check from 'lucide-react-native/icons/check';
import Landmark from 'lucide-react-native/icons/landmark';
import LockKeyhole from 'lucide-react-native/icons/lock-keyhole';
import MessageSquareText from 'lucide-react-native/icons/message-square-text';
import ScanText from 'lucide-react-native/icons/scan-text';
import Smartphone from 'lucide-react-native/icons/smartphone';
import ToggleRight from 'lucide-react-native/icons/toggle-right';
import Wallet from 'lucide-react-native/icons/wallet';
import { alerts } from '../alerts';
import { api, ORIGIN, useApi, type Account, type Money } from '../api';
import { Nest, Tile, type Icon } from '../art';
import { feel, Rise } from '../motion';
import { useColors } from '../theme';
import {
  Amount,
  Button,
  Card,
  Empty,
  FormScreen,
  Loading,
  Notice,
  Row,
  Text,
  useSave,
} from '../ui';

const EXPLAIN =
  'Android will ask you to let this app read your notifications.\n\n' +
  'It looks only at your messages app and payment apps. Messages about a payment are sent to your account, ' +
  'and the payment is saved. Everything else, and every one-time password, stays on your phone.\n\n' +
  'You can turn this off at any time.';

const lastUsed = (at: string) =>
  new Date(at).toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
  });

/** Whether it is working, in one look: the badge fills in when it is on. */
function State({
  icon: Picture,
  title,
  text,
  on,
  children,
}: {
  icon: Icon;
  title: string;
  text: string;
  on?: boolean;
  children?: ReactNode;
}) {
  const colors = useColors();
  return (
    <Rise
      style={{
        borderRadius: 28,
        padding: 22,
        gap: 20,
        overflow: 'hidden',
        backgroundColor: colors.slab,
      }}
    >
      <Nest />
      <View
        accessible
        accessibilityLabel={`${title}. ${text}`}
        accessibilityLiveRegion="polite"
        style={{ gap: 14 }}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
          <View
            style={{
              width: 56,
              height: 56,
              borderRadius: 28,
              overflow: 'hidden',
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: on ? colors.slabInk : undefined,
            }}
          >
            {!on && (
              <View
                style={{
                  position: 'absolute',
                  top: 0,
                  right: 0,
                  bottom: 0,
                  left: 0,
                  backgroundColor: colors.slabInk,
                  opacity: 0.16,
                }}
              />
            )}
            <Picture size={26} color={on ? colors.slab : colors.slabInk} strokeWidth={2.25} />
          </View>
          <Text size="title" weight="bold" tone="slabInk" style={{ flex: 1 }}>
            {title}
          </Text>
        </View>
        <Text tone="slabInk" style={{ opacity: 0.9 }}>
          {text}
        </Text>
      </View>
      {children}
    </Rise>
  );
}

function Step({
  icon,
  title,
  order,
  last,
  children,
}: {
  icon: Icon;
  title: string;
  order: number;
  last?: boolean;
  children: ReactNode;
}) {
  const colors = useColors();
  return (
    <Rise order={order} style={{ flexDirection: 'row', gap: 14 }}>
      <View style={{ alignItems: 'center' }}>
        <Tile icon={icon} />
        {!last && <View style={{ flex: 1, width: 2, backgroundColor: colors.accentSoft }} />}
      </View>
      <View style={{ flex: 1, gap: 8, paddingBottom: last ? 0 : 20 }}>
        <Text size="small" weight="medium" tone="textSecondary">
          {title}
        </Text>
        {children}
      </View>
    </Rise>
  );
}

/** One made-up payment on its way from a message to Finance. */
function HowItWorks() {
  const colors = useColors();
  const bubble = {
    alignSelf: 'flex-start',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 16,
    backgroundColor: colors.surfaceOverlay,
  } as const;
  return (
    <Card
      title="How it works"
      order={1}
      action={
        <Text size="small" tone="textMuted">
          Example
        </Text>
      }
    >
      <View style={{ padding: 16 }}>
        <Step order={2} icon={MessageSquareText} title="A bank message arrives">
          <View style={[bubble, { borderTopLeftRadius: 4 }]}>
            <Text size="small">Rs 250.00 paid from your account to Tea Stall. Ref 0000.</Text>
          </View>
        </Step>
        <Step order={4} icon={ScanText} title="The app picks out the payment">
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {['₹250.00', 'Tea Stall'].map((part) => (
              <View key={part} style={[bubble, { backgroundColor: colors.accentSoft }]}>
                <Text size="small" weight="semibold" tone="accentBrand">
                  {part}
                </Text>
              </View>
            ))}
          </View>
        </Step>
        <Step order={6} icon={Wallet} title="It is saved in Finance" last>
          <View
            style={[
              bubble,
              { alignSelf: 'stretch', flexDirection: 'row', alignItems: 'center', gap: 10 },
            ]}
          >
            <Text weight="medium" style={{ flex: 1 }}>
              Tea Stall
            </Text>
            <Amount minor="-25000" currency="INR" />
          </View>
        </Step>
      </View>
    </Card>
  );
}

export function AutoTrackingScreen() {
  const { data, error, reload } = useApi<Money>('accounts');
  const change = useSave();
  // Access is given on the phone's own screen, so it is read again on the way back.
  const [, look] = useState(0);
  useEffect(() => {
    const listening = AppState.addEventListener('change', () => look((n) => n + 1));
    return () => listening.remove();
  }, []);

  if (!alerts) {
    return (
      <FormScreen>
        <State
          icon={BellOff}
          title={Platform.OS === 'ios' ? 'Not on iPhone' : 'Use a helper app'}
          text={
            Platform.OS === 'ios'
              ? 'Apple does not let any app read your bank messages or payment notifications, so an iPhone cannot do this by itself.'
              : 'This version cannot read notifications. MacroDroid, a free app from the Play Store, can pass your bank messages on instead. Sign in on the website with the same email to see the steps.'
          }
        >
          {Platform.OS === 'android' && (
            <Button
              kind="slab"
              label="See the steps"
              onPress={() => void Linking.openURL(`${ORIGIN}/finance/auto`)}
            />
          )}
        </State>
        <Card order={1}>
          <Row
            first
            left={<Tile icon={Wallet} />}
            title="You can always add a payment in Finance"
            detail="It takes a few seconds."
          />
        </Card>
      </FormScreen>
    );
  }
  const phone = alerts;
  const rupee = data?.accounts.filter((a) => a.currency === 'INR') ?? [];
  const allowed = phone.allowed();
  const running = phone.running();

  const start = (account: Account) =>
    Alert.alert('Read payment messages?', EXPLAIN, [
      { text: 'Not now', style: 'cancel' },
      {
        text: 'Continue',
        onPress: () =>
          change.save(async () => {
            const { address } = await api<{ address: string }>(
              'POST',
              `accounts/${account.id}/capture`,
            );
            phone.start(address);
            await reload();
            if (phone.allowed()) feel.done();
            else phone.openSettings();
          }),
      },
    ]);
  const stop = (account: Account) =>
    change.save(async () => {
      await api('DELETE', `accounts/${account.id}/capture`);
      phone.stop();
      await reload();
    });

  return (
    <FormScreen>
      {(change.message() ?? error) && <Notice>{change.message() ?? error}</Notice>}
      {!running ? (
        <State
          icon={BellRing}
          title="Off"
          text="When your bank or a payment app tells you about a payment, it can be saved here by itself."
        />
      ) : allowed ? (
        <State
          on
          icon={Check}
          title="On"
          text="Make a small payment to try it. It shows in Finance in a minute or two."
        />
      ) : (
        <>
          <State
            icon={ToggleRight}
            title="One more step"
            text="Switch on notification access for Nested Flow."
          >
            <Button kind="slab" label="Open the switch" onPress={() => phone.openSettings()} />
          </State>
          <Card order={1} title="Is the switch grey?">
            <View style={{ padding: 16, gap: 8, alignItems: 'flex-start' }}>
              <Text size="small" tone="textSecondary">
                Open this app’s info, tap the three dots at the top, then Allow restricted settings.
                Come back and try again.
              </Text>
              <View style={{ marginLeft: -4 }}>
                <Button
                  small
                  kind="link"
                  label="Open app info"
                  onPress={() => void Linking.openSettings()}
                />
              </View>
            </View>
          </Card>
        </>
      )}

      {!running && <HowItWorks />}

      <Card order={2} title="Which account do your messages come from?">
        {!data && !error && <Loading rows={1} />}
        {data && rupee.length === 0 && (
          <Empty
            icon={Landmark}
            title="No rupee account yet"
            text="Add your bank account in Finance first. This reads rupee payments only."
          />
        )}
        {rupee.map((account, i) => (
          <Row
            key={account.id}
            first={i === 0}
            left={<Tile icon={Landmark} />}
            title={account.name}
            detail={
              !account.tracked
                ? undefined
                : account.trackedAt
                  ? `${running ? 'On' : 'Not on this phone'}, last message ${lastUsed(account.trackedAt)}`
                  : running
                    ? 'On, waiting for the first payment'
                    : 'Not on this phone'
            }
            right={
              account.tracked && running ? (
                <Button
                  small
                  kind="secondary"
                  label="Turn off"
                  busy={change.busy}
                  onPress={() => void stop(account)}
                />
              ) : (
                <Button small label="Turn on" busy={change.busy} onPress={() => start(account)} />
              )
            }
          />
        ))}
      </Card>
      {running && <HowItWorks />}

      <Card order={3}>
        <Row
          first
          left={<Tile icon={LockKeyhole} />}
          title="Only payment messages are sent"
          detail="One-time passwords and other messages never leave your phone."
        />
        <Row
          left={<Tile icon={Smartphone} />}
          title="Works with"
          detail="Bank SMS, Google Pay, PhonePe, Paytm, BHIM, CRED and Amazon."
        />
      </Card>
    </FormScreen>
  );
}
