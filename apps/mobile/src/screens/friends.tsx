import { useState } from 'react';
import { Alert, Share, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import Ellipsis from 'lucide-react-native/icons/ellipsis';
import HandCoins from 'lucide-react-native/icons/hand-coins';
import Plus from 'lucide-react-native/icons/plus';
import Send from 'lucide-react-native/icons/send';
import { namesIn, reminder, typedAmount } from '@nestedflow/domain/finance';
import { allocate, type Currency } from '@nestedflow/domain/money';
import { api, messageOf, useApi, type Friends, type Iou } from '../api';
import { Tile, toneOf } from '../art';
import { money, shortDay } from '../format';
import { feel } from '../motion';
import { celebrate } from '../party';
import { useAccount } from '../session';
import { useColors } from '../theme';
import {
  Button,
  Card,
  Choice,
  Empty,
  Field,
  FormScreen,
  Loading,
  Notice,
  Row,
  Segments,
  Text,
  useSave,
} from '../ui';
import { AmountField } from './finance';

const size = (minor: bigint) => String(minor < 0n ? -minor : minor);

/** Who owes whom. A payment that matches ticks itself off on the server. */
export function FriendsScreen() {
  const { navigate } = useNavigation();
  const colors = useColors();
  const { data, error, reload } = useApi<Friends>('friends');
  const change = useSave();
  const [upiId, setUpiId] = useState<string>();

  const people = new Map<string, Iou[]>();
  for (const iou of data?.open ?? []) {
    const key = `${iou.person.toLowerCase()} ${iou.currency}`;
    people.set(key, [...(people.get(key) ?? []), iou]);
  }

  const paid = (ious: Iou[]) =>
    change.save(async () => {
      await Promise.all(ious.map(({ id }) => api('POST', `friends/${id}/paid`)));
      celebrate();
      await reload();
    });
  const ask = (iou: Iou) =>
    Alert.alert(iou.person, `${money(size(BigInt(iou.amountMinor)), iou.currency)}`, [
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () =>
          void api('DELETE', `friends/${iou.id}`).then(reload, (e) =>
            Alert.alert('Not deleted', messageOf(e)),
          ),
      },
      { text: 'Close', style: 'cancel' },
      { text: 'Paid', onPress: () => void paid([iou]) },
    ]);
  const undo = (iou: Iou) =>
    Alert.alert(iou.person, 'Not paid after all?', [
      { text: 'It is paid', style: 'cancel' },
      {
        text: 'Not paid',
        onPress: () =>
          void change.save(async () => {
            await api('DELETE', `friends/${iou.id}/paid`);
            await reload();
          }),
      },
    ]);

  return (
    <FormScreen
      footer={
        data &&
        people.size > 0 && (
          <Button label="Split a bill" icon={Plus} onPress={() => navigate('Split')} />
        )
      }
    >
      {(change.message('upiId') ?? error) && <Notice>{change.message('upiId') ?? error}</Notice>}
      {!data && !error && (
        <Card>
          <Loading />
        </Card>
      )}
      {data && people.size === 0 && (
        <Card>
          <Empty
            icon={HandCoins}
            title="All square"
            text="Split a dinner, a trip or a cab. When your friend pays, it ticks itself off."
          >
            <Button label="Split a bill" icon={Plus} onPress={() => navigate('Split')} />
          </Empty>
        </Card>
      )}
      {[...people.values()].map((theirs, order) => {
        const { person, currency } = theirs[0]!;
        const total = theirs.reduce((sum, i) => sum + BigInt(i.amountMinor), 0n);
        return (
          <Card key={theirs[0]!.id} order={order}>
            <Row
              first
              left={<Tile letterOf={person} tone={toneOf(person)} />}
              title={person}
              detail={total > 0n ? 'Owes you' : total < 0n ? 'You owe' : 'Even'}
              right={
                <Text size="heading" weight="semibold">
                  {money(size(total), currency)}
                </Text>
              }
            />
            {theirs.map((iou) => (
              <Row
                key={iou.id}
                title={iou.note ?? 'No note'}
                detail={
                  shortDay(iou.createdOn) +
                  (BigInt(iou.amountMinor) < 0n && total > 0n ? ', you owe this' : '') +
                  (iou.saidPaidOn ? ', says it is paid' : '')
                }
                right={
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <Text>{money(size(BigInt(iou.amountMinor)), currency)}</Text>
                    <Ellipsis size={20} color={colors.textMuted} />
                  </View>
                }
                onPress={() => ask(iou)}
              />
            ))}
            <View style={{ flexDirection: 'row', gap: 10, padding: 16, paddingTop: 8 }}>
              {total > 0n && (
                <Button
                  small
                  kind="secondary"
                  icon={Send}
                  label="Send a link"
                  onPress={() =>
                    void change.save(async () => {
                      const { url } = await api<{ url: string }>('POST', 'friends/link', {
                        person,
                      });
                      void Share.share({
                        message: reminder({
                          person,
                          totalMinor: total,
                          currency: currency as Currency,
                          notes: theirs.flatMap(
                            (i) => (BigInt(i.amountMinor) > 0n && i.note) || [],
                          ),
                          link: url,
                        }),
                      });
                    })
                  }
                />
              )}
              <Button
                small
                kind="secondary"
                label={theirs.length > 1 ? 'All paid' : 'Paid'}
                busy={change.busy}
                onPress={() => void paid(theirs)}
              />
            </View>
          </Card>
        );
      })}
      {data && people.size > 0 && (
        <View style={{ gap: 10 }}>
          <Field
            label="Your UPI ID (optional)"
            value={upiId ?? data.upiId ?? ''}
            onChangeText={setUpiId}
            placeholder="name@bank"
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="email-address"
            maxLength={80}
            hint="Friends you send a link to see it, so that they can pay you."
            error={change.at('upiId')}
          />
          {upiId !== undefined && upiId !== (data.upiId ?? '') && (
            <Button
              small
              kind="secondary"
              label="Save UPI ID"
              busy={change.busy}
              onPress={() =>
                void change.save(async () => {
                  await api('PATCH', 'profile', { upiId: upiId.trim() || null });
                  feel.done();
                  await reload();
                })
              }
            />
          )}
        </View>
      )}
      {data && data.settled.length > 0 && (
        <Card title="Paid" order={people.size}>
          {data.settled.map((iou, i) => (
            <Row
              key={iou.id}
              first={i === 0}
              title={iou.person}
              detail={[iou.note, shortDay(iou.settledOn!), iou.settledById && 'by itself']
                .filter(Boolean)
                .join(', ')}
              right={
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                  <Text tone="textMuted">{money(size(BigInt(iou.amountMinor)), iou.currency)}</Text>
                  <Text size="small" weight="semibold" tone="accentBrand">
                    Undo
                  </Text>
                </View>
              }
              onPress={() => undo(iou)}
            />
          ))}
        </Card>
      )}
    </FormScreen>
  );
}

type How = 'split' | 'they-owe' | 'i-owe';

export function SplitScreen() {
  const { goBack } = useNavigation();
  const { user } = useAccount();
  const currency = user.baseCurrency as Currency;
  const { data } = useApi<Friends>('friends');
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [how, setHow] = useState<How>('split');
  const [people, setPeople] = useState<string[]>([]);
  const [name, setName] = useState('');
  const form = useSave();

  /** A name still in the box counts: nobody should have to press Add first. */
  const everyone = [...people, ...namesIn(name)].filter(
    (one, i, all) => all.findIndex((o) => o.toLowerCase() === one.toLowerCase()) === i,
  );
  const add = () => {
    setPeople(everyone);
    setName('');
  };
  const total = typedAmount(amount, currency);
  const shares = everyone.length + (how === 'split' ? 1 : 0);
  const share = total && everyone.length ? allocate(total, shares)[shares - 1]! : null;
  const offered = [...new Set([...people, ...(data?.names ?? [])])];

  return (
    <FormScreen
      footer={
        <Button
          label="Save"
          busy={form.busy}
          onPress={() =>
            form.save(async () => {
              await api('POST', 'friends', {
                amount,
                how,
                people: everyone,
                ...(note.trim() ? { note } : {}),
              });
              feel.done();
              goBack();
            })
          }
        />
      }
    >
      {form.message('amount', 'people', 'note') && (
        <Notice>{form.message('amount', 'people', 'note')}</Notice>
      )}
      <AmountField
        value={amount}
        currency={currency}
        onChangeText={setAmount}
        error={form.at('amount')}
      />
      <Segments<How>
        label="How"
        value={how}
        options={[
          { value: 'split', label: 'Split' },
          { value: 'they-owe', label: 'They owe me' },
          { value: 'i-owe', label: 'I owe' },
        ]}
        onChange={setHow}
      />
      <View style={{ gap: 12 }}>
        <Field
          label={how === 'i-owe' ? 'Whom do you owe?' : 'With whom?'}
          value={name}
          onChangeText={setName}
          onSubmitEditing={add}
          submitBehavior="submit"
          placeholder="Arjun, Sai, Imran"
          hint="More than one: put a comma between. Use the name you see when they pay you."
          autoCapitalize="words"
          maxLength={80}
          error={form.at('people')}
        />
        {name.trim() !== '' && how !== 'i-owe' && (
          <View style={{ alignSelf: 'flex-start' }}>
            <Button small kind="secondary" icon={Plus} label="Add another" onPress={add} />
          </View>
        )}
        {offered.length > 0 && (
          <Picked
            names={offered}
            on={people}
            onPress={(one) => {
              feel.tick();
              setPeople(
                people.includes(one)
                  ? people.filter((p) => p !== one)
                  : how === 'i-owe'
                    ? [one]
                    : [...people, one],
              );
            }}
          />
        )}
      </View>
      {share !== null && (
        <Text weight="medium" style={{ textAlign: 'center' }}>
          {how === 'i-owe'
            ? `You owe ${everyone[0]} ${money(String(share), currency)}`
            : `${everyone.join(', ')}: ${money(String(share), currency)}${everyone.length > 1 ? ' each' : ''}`}
        </Text>
      )}
      <Field
        label="What for? (optional)"
        value={note}
        onChangeText={setNote}
        placeholder="Dinner on Friday"
        maxLength={120}
        error={form.at('note')}
      />
    </FormScreen>
  );
}

/** Names to tick, more than one at a time. */
function Picked({
  names,
  on,
  onPress,
}: {
  names: string[];
  on: string[];
  onPress: (name: string) => void;
}) {
  return (
    <Choice
      many={on}
      value=""
      options={names.map((name) => ({ value: name, label: name }))}
      few={6}
      onChange={onPress}
    />
  );
}
