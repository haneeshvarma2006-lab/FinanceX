import { useState } from 'react';
import { useNavigation } from '@react-navigation/native';
import CircleCheck from 'lucide-react-native/icons/circle-check';
import { api, useApi, type Money, type Unsorted } from '../api';
import { Tile, toneOf } from '../art';
import { money } from '../format';
import { feel, Rise } from '../motion';
import { useAccount } from '../session';
import { Button, Card, Choice, Empty, FormScreen, Loading, Notice, Text, useSave } from '../ui';
import { categories } from './finance';

const PEOPLE = ['Friends & family', 'Transport', 'Local shops'];

const times = (n: number) => `${n} payment${n === 1 ? '' : 's'}`;

/** One name at a time: pick what it is, and everything paid to it is filed. */
export function SortScreen() {
  const { goBack } = useNavigation();
  const { user } = useAccount();
  const places = useApi<Unsorted[]>('unsorted');
  const accounts = useApi<Money>('accounts');
  const [seen, setSeen] = useState<string[]>([]);
  const [picked, setPicked] = useState<string | null>(null);
  const form = useSave();

  const left = places.data?.filter(({ key }) => !seen.includes(key));
  const place = left?.[0];
  if (!place) {
    return (
      <FormScreen>
        {places.error && <Notice>{places.error}</Notice>}
        <Card>
          {!left ? (
            <Loading />
          ) : (
            <Empty
              icon={CircleCheck}
              title={places.data?.length ? 'That was the last one' : 'All sorted'}
              text="New payments from the same names will know their category."
            >
              <Button label="Done" onPress={goBack} />
            </Empty>
          )}
        </Card>
      </FormScreen>
    );
  }

  const guess = place.guess ?? '';
  const chosen = picked ?? guess;
  const names = accounts.data?.spendingNames ?? [];
  const next = () => {
    setSeen([...seen, place.key]);
    setPicked(null);
  };

  return (
    <FormScreen
      footer={
        <>
          {chosen !== '' && (
            <Button
              label={`Save ${times(place.count)} as ${chosen}`}
              busy={form.busy}
              onPress={() =>
                form.save(async () => {
                  await api('POST', 'unsorted', { key: place.key, category: chosen });
                  feel.done();
                  next();
                })
              }
            />
          )}
          {!form.busy && <Button kind="secondary" label="Skip" onPress={next} />}
        </>
      }
    >
      {(form.message() ?? accounts.error) && <Notice>{form.message() ?? accounts.error}</Notice>}
      <Text size="small" weight="medium" tone="textSecondary" style={{ textAlign: 'center' }}>
        {left.length === 1 ? 'Last name' : `${left.length} names left`}
      </Text>
      <Rise key={place.key} style={{ alignItems: 'center', gap: 6 }}>
        <Tile letterOf={place.name} tone={toneOf(place.name)} size={84} />
        <Text
          size="heading"
          weight="semibold"
          accessibilityRole="header"
          style={{ textAlign: 'center', marginTop: 10 }}
        >
          {place.name}
        </Text>
        <Text tone="textSecondary">
          {times(place.count)} · {money(place.spentMinor, user.baseCurrency)}
        </Text>
      </Rise>
      <Choice
        label="What is it?"
        value={chosen}
        options={categories(
          // The likely one first, or what a person's name with no other clue usually is.
          [...new Set([...(guess ? [guess] : []), ...PEOPLE, ...names])],
        ).slice(1)}
        onChange={setPicked}
      />
      {!guess && (
        <Text size="small" tone="textMuted">
          Auto, cab and Rapido drivers are paid by their own name. They go under Transport.
        </Text>
      )}
    </FormScreen>
  );
}
