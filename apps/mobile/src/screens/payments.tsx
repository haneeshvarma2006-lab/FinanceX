import { Fragment, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, TextInput, View } from 'react-native';
import { useNavigation, type RouteProp } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import ArrowLeftRight from 'lucide-react-native/icons/arrow-left-right';
import ListChecks from 'lucide-react-native/icons/list-checks';
import Search from 'lucide-react-native/icons/search';
import X from 'lucide-react-native/icons/x';
import { api, useApi, type Money, type Payments, type Transaction } from '../api';
import { categoryIcon, Tile, toneOf } from '../art';
import { money, shortDay } from '../format';
import type { Screens } from '../nav';
import { font, useColors } from '../theme';
import {
  Amount,
  Button,
  Card,
  Empty,
  IconButton,
  Loading,
  Notice,
  Row,
  Segments,
  Text,
  useSave,
} from '../ui';

/** What a payment was for, or the first letter of who it was with. */
export function PaymentTile({
  payment,
  category,
  size,
}: {
  payment: Transaction;
  category?: string;
  size?: number;
}) {
  if (payment.kind === 'transfer') return <Tile icon={ArrowLeftRight} size={size} />;
  if (category) return <Tile icon={categoryIcon(category)} tone={toneOf(category)} size={size} />;
  return <Tile letterOf={payment.description} tone={toneOf(payment.description)} size={size} />;
}

/** One payment in a list, under its day when the one before it was on another. */
export function PaymentRow({
  payment,
  before,
  category,
}: {
  payment: Transaction;
  before?: Transaction;
  category?: string;
}) {
  const { navigate } = useNavigation();
  const newDay = payment.occurredOn !== before?.occurredOn;
  return (
    <Fragment>
      {newDay && (
        <Text
          size="small"
          weight="semibold"
          tone="textMuted"
          accessibilityRole="header"
          style={{ paddingHorizontal: 16, paddingTop: 18, paddingBottom: 2 }}
        >
          {shortDay(payment.occurredOn)}
        </Text>
      )}
      <Row
        first={newDay}
        left={<PaymentTile payment={payment} category={category} />}
        title={payment.description}
        detail={
          category ??
          { income: 'Money in', expense: 'No category', transfer: 'Transfer' }[payment.kind]
        }
        right={
          <Amount
            minor={payment.amountMinor}
            currency={payment.currency}
            plain={payment.kind === 'transfer'}
          />
        }
        onPress={() => navigate('Payment', { payment })}
      />
    </Fragment>
  );
}

const FILTERS = {
  all: '',
  out: '&direction=out',
  in: '&direction=in',
  none: '&category=none',
};

/** Every payment, found by name and by direction. More arrive as the list is scrolled. */
export function PaymentsScreen({ route }: { route: RouteProp<Screens, 'Payments'> }) {
  const { account, category, place, from, to } = route.params ?? {};
  const { navigate } = useNavigation();
  const colors = useColors();
  const { bottom } = useSafeAreaInsets();
  const [typed, setTyped] = useState('');
  const [words, setWords] = useState('');
  const [filter, setFilter] = useState<keyof typeof FILTERS>('all');
  // Asks once the typing pauses, not at every letter.
  useEffect(() => {
    const pause = setTimeout(() => setWords(typed.trim()), 300);
    return () => clearTimeout(pause);
  }, [typed]);

  const path =
    'transactions?pageSize=50' +
    (words && `&q=${encodeURIComponent(words)}`) +
    FILTERS[filter] +
    Object.entries({ account, category, place, from, to })
      .map(([name, value]) => (value ? `&${name}=${encodeURIComponent(value)}` : ''))
      .join('');
  const accounts = useApi<Money>('accounts');
  const first = useApi<Payments>(path);
  const [more, setMore] = useState<Payments | null>(null);
  const loading = useSave();
  // A fresh first page may have moved every row: older ones are asked for again.
  useEffect(() => setMore(null), [first.data]);
  const current = useRef(first.data);
  current.current = first.data;

  const last = more ?? first.data;
  const payments = [...(first.data?.items ?? []), ...(more?.items ?? [])];
  const names = new Map(accounts.data?.categories.map((c) => [c.id, c.name]));
  const showMore = () => {
    if (!last?.hasNext) return;
    const under = first.data;
    void loading.save(async () => {
      const next = await api<Payments>('GET', `${path}&page=${last.page + 1}`);
      // The search may have changed while it was on its way.
      if (current.current !== under) return;
      setMore({ ...next, items: [...(more?.items ?? []), ...next.items] });
    });
  };
  const unsorted = filter === 'none' || category === 'none';

  return (
    <View style={{ flex: 1, backgroundColor: colors.surfaceSunken }}>
      <View style={{ paddingHorizontal: 16, paddingTop: 8, paddingBottom: 12, gap: 12 }}>
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: 10,
            paddingLeft: 18,
            paddingRight: 6,
            borderRadius: 28,
            backgroundColor: colors.surfaceRaised,
          }}
        >
          <Search size={20} color={colors.textMuted} strokeWidth={2.25} />
          <TextInput
            accessibilityLabel="Search payments"
            placeholder="Shop or person"
            placeholderTextColor={colors.textMuted}
            cursorColor={colors.accentBrand}
            selectionColor={colors.accentBrand}
            value={typed}
            onChangeText={setTyped}
            autoCorrect={false}
            maxLength={80}
            returnKeyType="search"
            style={{
              flex: 1,
              minHeight: 56,
              color: colors.textPrimary,
              fontFamily: font.regular,
              fontSize: 16,
            }}
          />
          {typed !== '' && <IconButton icon={X} label="Clear" onPress={() => setTyped('')} />}
        </View>
        {!category && (
          <Segments
            label="Show"
            value={filter}
            options={[
              { value: 'all', label: 'All' },
              { value: 'out', label: 'Out' },
              { value: 'in', label: 'In' },
              { value: 'none', label: 'Unsorted' },
            ]}
            onChange={setFilter}
          />
        )}
      </View>
      <FlatList
        data={payments}
        keyExtractor={(payment) => payment.id}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        refreshing={first.refreshing}
        onRefresh={first.refresh}
        onEndReached={showMore}
        onEndReachedThreshold={1}
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: bottom + 24 }}
        ListHeaderComponent={
          <View style={{ gap: 12, paddingBottom: 12 }}>
            {first.error && <Notice>{first.error}</Notice>}
            {first.data && first.data.total > 0 && (
              <Text size="small" weight="medium" tone="textSecondary" style={{ paddingLeft: 4 }}>
                {[
                  `${first.data.total} payment${first.data.total === 1 ? '' : 's'}`,
                  ...first.data.totals.flatMap(({ currency, outMinor, inMinor }) => [
                    ...(outMinor === '0' ? [] : [`${money(outMinor, currency)} out`]),
                    ...(inMinor === '0' ? [] : [`${money(inMinor, currency)} in`]),
                  ]),
                ].join(' · ')}
              </Text>
            )}
            {unsorted && payments.length > 0 && (
              <Button
                kind="secondary"
                icon={ListChecks}
                label="Sort them by name"
                onPress={() => navigate('Sort')}
              />
            )}
          </View>
        }
        ListEmptyComponent={
          first.error ? undefined : (
            <Card>
              {!first.data ? (
                <Loading rows={6} />
              ) : words ? (
                <Empty icon={Search} title="Nothing found" text="Try a shorter part of the name." />
              ) : (
                <Empty
                  icon={ListChecks}
                  title={unsorted ? 'All sorted' : 'No payments here'}
                  text={
                    unsorted
                      ? 'Every payment here has a category.'
                      : 'Payments show up here as you add them.'
                  }
                />
              )}
            </Card>
          )
        }
        renderItem={({ item, index }) => (
          <View
            style={{
              backgroundColor: colors.surfaceRaised,
              overflow: 'hidden',
              ...(index === 0 && { borderTopLeftRadius: 22, borderTopRightRadius: 22 }),
              ...(index === payments.length - 1 && {
                borderBottomLeftRadius: 22,
                borderBottomRightRadius: 22,
              }),
            }}
          >
            <PaymentRow
              payment={item}
              before={payments[index - 1]}
              category={names.get(item.categoryId ?? '')}
            />
          </View>
        )}
        ListFooterComponent={
          <View style={{ paddingTop: 16 }}>
            {loading.busy && <ActivityIndicator color={colors.accentBrand} />}
            {loading.message() && <Notice>{loading.message()}</Notice>}
          </View>
        }
      />
    </View>
  );
}
