import { useState } from 'react';
import { useNavigation } from '@react-navigation/native';
import { toDecimalString, type Currency } from '@nestedflow/domain/money';
import { api, useApi, type Ahead, type Money } from '../api';
import { feel } from '../motion';
import { Button, Card, Field, FormScreen, Loading, Notice, Text, useSave } from '../ui';

const SPENDABLE = ['cash', 'bank', 'card'];

/** What is really in each account and the day money comes in, for when the sum has drifted. */
export function SetRightScreen() {
  const { goBack } = useNavigation();
  const { data, error } = useApi<Money>('accounts');
  const ahead = useApi<Ahead>('ahead');
  const [typed, setTyped] = useState<Record<string, string>>({});
  const [day, setDay] = useState<string>();
  const [wrong, setWrong] = useState('');
  const form = useSave();

  const accounts = data?.accounts.filter((a) => SPENDABLE.includes(a.kind)) ?? [];
  const payday = day ?? String(ahead.data?.payday ?? '');

  const save = () =>
    form.save(async () => {
      // Only what was changed: the rest keep their history as it is.
      for (const { id } of accounts) {
        if (typed[id] === undefined) continue;
        setWrong(id);
        await api('POST', `accounts/${id}/balance`, { balance: typed[id] });
      }
      setWrong('payday');
      if (day !== undefined) {
        await api('PATCH', 'profile', { payday: day.trim() ? Number(day) : null });
      }
      feel.done();
      goBack();
    });

  return (
    <FormScreen footer={data && <Button label="Save" busy={form.busy} onPress={save} />}>
      {(form.message('balance', 'payday') ?? error) && (
        <Notice>{form.message('balance', 'payday') ?? error}</Notice>
      )}
      <Text tone="textSecondary">
        Open your bank app, and type what it says. Your payments stay as they are.
      </Text>
      {!data && !error && (
        <Card>
          <Loading />
        </Card>
      )}
      {accounts.map(({ id, name, currency, balanceMinor }) => (
        <Field
          key={id}
          label={`${name} has now`}
          keyboardType="numbers-and-punctuation"
          maxLength={20}
          value={typed[id] ?? toDecimalString(BigInt(balanceMinor), currency as Currency)}
          onChangeText={(next) => setTyped({ ...typed, [id]: next })}
          error={wrong === id ? form.at('balance') : undefined}
        />
      ))}
      {data && (
        <Field
          label="Day your money comes in"
          keyboardType="number-pad"
          maxLength={2}
          placeholder="1"
          value={payday}
          onChangeText={(next) => setDay(next.replace(/\D/g, ''))}
          hint="The day of the month, like 1 or 28. Leave it empty if there is no fixed day."
          error={
            wrong === 'payday' && form.at('payday') ? 'A day of the month, 1 to 31' : undefined
          }
        />
      )}
    </FormScreen>
  );
}
