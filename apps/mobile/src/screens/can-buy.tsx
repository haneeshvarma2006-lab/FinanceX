import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import CircleCheck from 'lucide-react-native/icons/circle-check';
import CircleX from 'lucide-react-native/icons/circle-x';
import TriangleAlert from 'lucide-react-native/icons/triangle-alert';
import { buyAdvice, roughly, typedAmount } from '@nestedflow/domain/finance';
import { toDecimalString, type Currency } from '@nestedflow/domain/money';
import { api, useApi, type Ahead } from '../api';
import { dayAfter, isoDay, shortDay } from '../format';
import { feel, Rise } from '../motion';
import { useAccount } from '../session';
import { useColors, type Colors } from '../theme';
import { Button, Field, FormScreen, Notice, Text, useSave } from '../ui';
import { AmountField } from './finance';

const LOOK = {
  yes: { icon: CircleCheck, ink: 'positive', soft: 'positiveSoft' },
  tight: { icon: TriangleAlert, ink: 'warning', soft: 'warningSoft' },
  no: { icon: CircleX, ink: 'negative', soft: 'negativeSoft' },
} as const satisfies Record<string, { icon: unknown; ink: keyof Colors; soft: keyof Colors }>;

type Answer = { price: string; priceMinor: bigint; verdict: keyof typeof LOOK };

/** A price, what there is, and an answer that changes as either is typed. Needs no account. */
export function BuyCheck({
  currency,
  data,
  onAnswer,
}: {
  currency: Currency;
  data?: Ahead | null;
  onAnswer?: (answer: Answer | null) => void;
}) {
  const colors = useColors();
  const [price, setPrice] = useState('');
  // What is typed here wins over what the records say, until the page closes.
  const [typed, setTyped] = useState<{ have?: string; bills?: string; days?: string }>({});

  const known = (minor?: string) =>
    minor && BigInt(minor) > 0n
      ? toDecimalString(BigInt(minor), currency).replace(/\.00$/, '')
      : '';
  const have = typed.have ?? known(data?.balanceMinor);
  const bills = typed.bills ?? known(data?.billsMinor);
  const days = typed.days ?? String(data?.days ?? 30);

  const priceMinor = typedAmount(price, currency);
  const haveMinor = typedAmount(have, currency);
  const billsMinor = bills.trim() === '' ? 0n : typedAmount(bills, currency);
  const advice =
    priceMinor && haveMinor !== null && billsMinor !== null
      ? buyAdvice(
          priceMinor,
          {
            freeMinor: haveMinor - billsMinor,
            days: Math.min(366, Math.max(1, Math.trunc(Number(days)) || 1)),
            usualPerDayMinor: data?.usualPerDayMinor ? BigInt(data.usualPerDayMinor) : null,
            // Not once they try other numbers: it is about their own.
            leftTodayMinor:
              data && Object.keys(typed).length === 0 ? BigInt(data.leftTodayMinor) : undefined,
          },
          currency,
          data?.favourite && {
            name: data.favourite.name,
            averageMinor: BigInt(data.favourite.averageMinor),
          },
        )
      : null;
  const look = advice && LOOK[advice.verdict];

  const verdict = advice?.verdict;
  useEffect(() => {
    onAnswer?.(verdict && priceMinor ? { price, priceMinor, verdict } : null);
  }, [onAnswer, price, priceMinor, verdict]);

  return (
    <>
      <AmountField value={price} currency={currency} onChangeText={setPrice} />
      {advice && look ? (
        <Rise
          key={advice.verdict}
          style={{ borderRadius: 24, padding: 20, gap: 8, backgroundColor: colors[look.soft] }}
        >
          <View accessibilityLiveRegion="polite" style={{ gap: 8 }}>
            <look.icon size={30} color={colors[look.ink]} strokeWidth={2.25} />
            <Text size="title" weight="bold">
              {advice.title}
            </Text>
            <Text>{advice.text}</Text>
            {advice.same && (
              <Text size="small" tone="textSecondary">
                {advice.same}
              </Text>
            )}
          </View>
        </Rise>
      ) : (
        <Text tone="textMuted" style={{ textAlign: 'center' }}>
          {haveMinor === null
            ? 'Type the price, and below it the money you have.'
            : 'Type what it costs.'}
        </Text>
      )}
      <Field
        label="Money you have"
        keyboardType="decimal-pad"
        maxLength={14}
        placeholder="0"
        value={have}
        onChangeText={(next) => setTyped({ ...typed, have: next })}
      />
      <View style={{ flexDirection: 'row', gap: 12 }}>
        <View style={{ flex: 1 }}>
          <Field
            label="Bills to pay first"
            keyboardType="decimal-pad"
            maxLength={14}
            placeholder="0"
            value={bills}
            onChangeText={(next) => setTyped({ ...typed, bills: next })}
          />
        </View>
        <View style={{ flex: 1 }}>
          <Field
            label="Days until payday"
            keyboardType="number-pad"
            maxLength={3}
            value={days}
            onChangeText={(next) => setTyped({ ...typed, days: next })}
          />
        </View>
      </View>
      <Text size="small" tone="textMuted">
        {data?.payer
          ? `Counting to ${shortDay(data.until)}, when ${data.payer} usually pays you. `
          : have && data
            ? 'Filled in from your accounts and bills. '
            : ''}
        Change any number that is not right. It is a sum, not financial advice.
      </Text>
    </>
  );
}

export function CanBuyScreen() {
  const { navigate } = useNavigation();
  const { user } = useAccount();
  const currency = user.baseCurrency as Currency;
  const { data, error } = useApi<Ahead>('ahead');
  const [answer, setAnswer] = useState<Answer | null>(null);
  const [asked, setAsked] = useState('');
  const form = useSave();
  const later = dayAfter(isoDay(), 3);

  const askLater = ({ price, priceMinor }: Answer) =>
    form.save(async () => {
      await api('POST', 'tasks', {
        title: `Still want it? ${roughly(priceMinor, currency)}`,
        scheduledFor: later,
      });
      setAsked(price);
      feel.done();
    });

  return (
    <FormScreen
      footer={
        answer && (
          <>
            {asked === answer.price ? (
              <Text size="small" tone="textSecondary" style={{ textAlign: 'center' }}>
                On your task list for {shortDay(later)}.
              </Text>
            ) : (
              <Button
                kind={answer.verdict === 'yes' ? 'secondary' : 'primary'}
                label="Ask me again in 3 days"
                busy={form.busy}
                onPress={() => askLater(answer)}
              />
            )}
            {answer.verdict !== 'yes' && (
              <Button
                kind="secondary"
                label="Save up for it"
                onPress={() => navigate('AddGoal', { target: answer.price })}
              />
            )}
          </>
        )
      }
    >
      {(form.message() ?? error) && <Notice>{form.message() ?? error}</Notice>}
      <BuyCheck currency={currency} data={data} onAnswer={setAnswer} />
    </FormScreen>
  );
}
