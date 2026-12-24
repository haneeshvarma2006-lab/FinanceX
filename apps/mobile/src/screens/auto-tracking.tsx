import { useEffect, useState } from 'react';
import { Alert, AppState, Linking, Platform } from 'react-native';
import { alerts } from '../alerts';
import { api, useApi, type Account, type Money } from '../api';
import { Button, Card, Empty, FormScreen, Loading, Notice, Row, Text, useSave } from '../ui';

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
        <Text>
          {Platform.OS === 'ios'
            ? 'Apple does not let any app read your bank messages or payment notifications, so an iPhone cannot do this by itself.'
            : 'This version of the app cannot read notifications, so it cannot save payments by itself. The other version can.'}
        </Text>
        <Text tone="textSecondary">
          You can still add each payment in Finance. It takes a few seconds.
        </Text>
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
            if (!phone.allowed()) phone.openSettings();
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
      <Text tone="textSecondary">
        When your bank or a payment app tells you about a payment, it is saved here by itself.
        One-time passwords and other messages never leave your phone.
      </Text>

      {running && !allowed && (
        <>
          <Notice>One more step: switch on notification access for Nested Flow.</Notice>
          <Button label="Open the switch" onPress={() => phone.openSettings()} />
          <Text size="small" tone="textSecondary">
            Is the switch grey? Open this app’s info, tap the three dots at the top, then Allow
            restricted settings. Come back and try again.
          </Text>
          <Button
            small
            kind="link"
            label="Open app info"
            onPress={() => void Linking.openSettings()}
          />
        </>
      )}
      {running && allowed && (
        <Notice tone="accentBrand">
          On. Make a small payment to try it. It shows in Finance in a minute or two.
        </Notice>
      )}

      <Card title="Which account do your messages come from?">
        {!data && !error && <Loading />}
        {data && rupee.length === 0 && (
          <Empty
            title="No rupee account yet"
            text="Add your bank account in Finance first. This reads rupee payments only."
          />
        )}
        {rupee.map((account, i) => (
          <Row
            key={account.id}
            first={i === 0}
            title={account.name}
            detail={
              !account.tracked
                ? undefined
                : account.trackedAt
                  ? `On, last message ${lastUsed(account.trackedAt)}`
                  : 'On, waiting for the first payment'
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
      <Text size="small" tone="textMuted">
        Works with bank SMS, Google Pay, PhonePe, Paytm, BHIM, CRED and Amazon.
      </Text>
    </FormScreen>
  );
}
