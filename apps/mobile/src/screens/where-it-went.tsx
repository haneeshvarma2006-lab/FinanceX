import { useRef, useState } from 'react';
import { Animated, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import ChevronLeft from 'lucide-react-native/icons/chevron-left';
import ChevronRight from 'lucide-react-native/icons/chevron-right';
import { brandLook, PLAIN_LOOK, wheelOf } from '@nestedflow/domain/finance';
import type { Spending } from '../api';
import { categoryIcon, Tile, toneOf } from '../art';
import { daysIn, isoDay, longMonth, money, shiftMonth, shortDay } from '../format';
import { feel, Press, useProgress } from '../motion';
import { useAccount } from '../session';
import { useColors, useTheme } from '../theme';
import { Button, Card, IconButton, Loading, Segments, Text } from '../ui';
import { Wheel } from '../wheel';

const TOP = 4;
const TALL = 84;

function Bar({ share, fill }: { share: number; fill: string }) {
  const colors = useColors();
  const drawn = useProgress(Math.max(share, 0.02), { delay: 150, duration: 700, native: false });
  return (
    <View style={{ height: 6, borderRadius: 3, backgroundColor: colors.surfaceOverlay }}>
      <Animated.View
        style={{
          height: 6,
          borderRadius: 3,
          backgroundColor: fill,
          width: drawn.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }),
        }}
      />
    </View>
  );
}

/** A bar for each day of the month. Tap one, or slide along them, to read it. */
function Days({
  month,
  days,
  picked,
  onPick,
}: {
  month: string;
  days: Spending['days'];
  picked: string | null;
  onPick: (day: string | null) => void;
}) {
  const colors = useColors();
  const { baseCurrency } = useAccount().user;
  const grown = useProgress(1, { delay: 100, duration: 600 });
  const width = useRef(1);
  const finger = useRef({ x: 0, y: 0, sliding: false });
  const count = daysIn(month);
  const spent = new Map(days.map((d) => [d.day, BigInt(d.spentMinor)]));
  const most = [...spent.values()].reduce((max, v) => (v > max ? v : max), 1n);
  const dayOf = (n: number) =>
    `${month}-${String(Math.min(Math.max(n, 1), count)).padStart(2, '0')}`;
  const under = (x: number) => dayOf(Math.ceil((x / width.current) * count));
  const pick = (day: string | null) => {
    if (day === picked) return;
    feel.tick();
    onPick(day);
  };
  const step = (by: number) => pick(dayOf(picked ? Number(picked.slice(8)) + by : 1));

  return (
    <View
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel="Spending by day"
      accessibilityValue={{
        text: picked
          ? `${shortDay(picked)}, ${money(String(spent.get(picked) ?? 0n), baseCurrency)}`
          : 'Whole month',
      }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(e) => step(e.nativeEvent.actionName === 'increment' ? 1 : -1)}
      onLayout={(e) => (width.current = e.nativeEvent.layout.width || 1)}
      onStartShouldSetResponder={() => true}
      // Sliding along the days is ours; up and down still scrolls the page.
      onResponderTerminationRequest={() => !finger.current.sliding}
      onResponderGrant={({ nativeEvent: e }) => {
        finger.current = { x: e.pageX, y: e.pageY, sliding: false };
      }}
      onResponderMove={({ nativeEvent: e }) => {
        const across = Math.abs(e.pageX - finger.current.x);
        if (across > 8 && across > Math.abs(e.pageY - finger.current.y)) {
          finger.current.sliding = true;
        }
        if (finger.current.sliding) pick(under(e.locationX));
      }}
      onResponderRelease={({ nativeEvent: e }) => {
        if (finger.current.sliding) return;
        const day = under(e.locationX);
        pick(day === picked ? null : day);
      }}
      style={{ gap: 6 }}
    >
      <Animated.View
        // The finger's place is measured in the row, not in one bar.
        pointerEvents="none"
        style={{
          height: TALL,
          flexDirection: 'row',
          alignItems: 'flex-end',
          gap: 2,
          transformOrigin: 'bottom',
          transform: [{ scaleY: grown }],
        }}
      >
        {Array.from({ length: count }, (_, i) => {
          const day = dayOf(i + 1);
          const value = spent.get(day) ?? 0n;
          return (
            <View
              key={day}
              style={{
                flex: 1,
                height:
                  value > 0n ? Math.max(6, (Number((value * 1000n) / most) / 1000) * TALL) : 3,
                borderTopLeftRadius: 4,
                borderTopRightRadius: 4,
                backgroundColor:
                  day === picked || value > 0n ? colors.accentBrand : colors.borderSubtle,
                opacity: picked && day !== picked ? 0.35 : 1,
              }}
            />
          );
        })}
      </Animated.View>
      <View
        pointerEvents="none"
        style={{ flexDirection: 'row', justifyContent: 'space-between' }}
        aria-hidden
      >
        {[1, Math.ceil(count / 2), count].map((n) => (
          <Text key={n} size="small" tone="textMuted" maxFontSizeMultiplier={1.2}>
            {n}
          </Text>
        ))}
      </View>
    </View>
  );
}

/** A month of spending: turn to another month, go round the wheel, press a day, open a category. */
export function WhereItWent({
  month,
  onMonth,
  spending,
  error,
  only,
}: {
  month: string;
  onMonth: (month: string) => void;
  spending?: Spending;
  error: string | null;
  /** The one currency that is counted, when there are accounts in others. */
  only?: string;
}) {
  const { navigate } = useNavigation();
  const theme = useTheme();
  const { baseCurrency } = useAccount().user;
  const [picked, setPicked] = useState<string | null>(null);
  const [part, setPart] = useState<string | null>(null);
  const [all, setAll] = useState(false);
  const [detailed, setDetailed] = useState(false);
  const day = picked?.startsWith(month) ? picked : null;
  const spentOn = spending?.days.find((d) => d.day === day)?.spentMinor ?? '0';
  const turn = (by: number) => {
    feel.tick();
    onMonth(shiftMonth(month, by));
  };
  const span = { from: `${month}-01`, to: `${month}-31` };
  const list = detailed
    ? (spending?.places ?? []).map(({ name, category, count, spentMinor }) => ({
        id: name,
        name,
        spentMinor,
        detail: `${count} payment${count === 1 ? '' : 's'}${category ? `, ${category}` : ''}`,
        tile: { letterOf: name, tone: toneOf(name) },
        payments: { title: name, place: name, ...span },
      }))
    : (spending?.categories ?? []).map(({ id, name, spentMinor }) => ({
        id,
        name,
        spentMinor,
        detail: null,
        tile: {
          icon: categoryIcon(name),
          tone: id === 'none' ? ('textMuted' as const) : toneOf(name),
        },
        payments: { title: name, category: id, ...span },
      }));
  const slices = wheelOf(list.map((row) => ({ ...row, spentMinor: BigInt(row.spentMinor) })));
  const slice = slices.find((s) => s.id === part);
  const chosen = list.find((row) => row.id === slice?.id);
  // One left over is shown rather than hidden behind a button.
  const cut = all || list.length <= TOP + 1 ? list.length : TOP;
  const most = BigInt(list[0]?.spentMinor ?? 1) || 1n;

  return (
    <Card
      order={1}
      title="Where it went"
      action={
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <IconButton icon={ChevronLeft} label="Month before" onPress={() => turn(-1)} />
          {month < isoDay().slice(0, 7) && (
            <IconButton icon={ChevronRight} label="Month after" onPress={() => turn(1)} />
          )}
        </View>
      }
    >
      {!spending ? (
        error ? (
          <Text size="small" tone="negative" style={{ padding: 18 }}>
            {error}
          </Text>
        ) : (
          <Loading />
        )
      ) : (
        <View style={{ padding: 18, gap: 20 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <View style={{ flex: 1, gap: 2 }}>
              <Text size="title" weight="bold" numberOfLines={1} adjustsFontSizeToFit>
                {money(spending.spentMinor, baseCurrency)}
              </Text>
              <Text size="small" tone="textMuted">
                {longMonth(month)}
                {only && `, only ${only}`}
              </Text>
            </View>
            {spending.spentMinor !== '0' && (
              <Button
                small
                kind="secondary"
                label="See payments"
                onPress={() => navigate('Payments', { title: longMonth(month), ...span })}
              />
            )}
          </View>
          {list.length > 0 && (
            <Segments
              label="How closely to look"
              value={detailed ? 'detailed' : 'basic'}
              options={[
                { value: 'basic', label: 'Basic' },
                { value: 'detailed', label: 'Detailed' },
              ]}
              onChange={(to) => {
                setDetailed(to === 'detailed');
                setAll(false);
                setPart(null);
              }}
            />
          )}
          {slices.length > 0 && (
            <View style={{ gap: 8 }}>
              <Wheel
                key={`${month}${detailed}`}
                slices={slices}
                picked={slice}
                onPick={setPart}
                total={spending.spentMinor}
                money={(minor) => money(minor, baseCurrency)}
              />
              <View style={{ minHeight: 44, alignItems: 'center', justifyContent: 'center' }}>
                {chosen ? (
                  <Button
                    small
                    kind="link"
                    label={`See ${chosen.name} payments`}
                    onPress={() => navigate('Payments', chosen.payments)}
                  />
                ) : (
                  <Text size="small" tone="textMuted">
                    {slice ? 'All the smaller ones together' : 'Tap a colour, or slide round it'}
                  </Text>
                )}
              </View>
            </View>
          )}
          {list.slice(0, cut).map(({ id, name, spentMinor, detail, tile, payments }) => {
            const look = (slices.find((s) => s.id === id)?.look ?? brandLook(name) ?? PLAIN_LOOK)[
              theme
            ];
            return (
              <Press
                key={id}
                accessibilityRole="button"
                accessibilityLabel={[name, detail, money(spentMinor, baseCurrency)]
                  .filter(Boolean)
                  .join(', ')}
                onPress={() => navigate('Payments', payments)}
                style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}
              >
                <Tile {...tile} look={look} size={40} />
                <View style={{ flex: 1, gap: 8 }}>
                  <View style={{ flexDirection: 'row', gap: 12 }}>
                    <View style={{ flex: 1 }}>
                      <Text
                        size="small"
                        weight="semibold"
                        numberOfLines={1}
                        style={{ color: look.word }}
                      >
                        {name}
                      </Text>
                      {detail && (
                        <Text size="small" tone="textMuted" numberOfLines={1}>
                          {detail}
                        </Text>
                      )}
                    </View>
                    <Text size="small" weight="semibold">
                      {money(spentMinor, baseCurrency)}
                    </Text>
                  </View>
                  <Bar
                    share={Number((BigInt(spentMinor) * 1000n) / most) / 1000}
                    fill={look.fill}
                  />
                </View>
              </Press>
            );
          })}
          {cut < list.length && (
            <Button
              small
              kind="link"
              label={`Show all ${list.length} ${detailed ? 'names' : 'categories'}`}
              onPress={() => setAll(true)}
            />
          )}
          {list.length > 0 && (
            <View style={{ gap: 12 }}>
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  minHeight: 44,
                }}
              >
                <Text size="small" weight="semibold">
                  {day ? `${shortDay(day)}: ${money(spentOn, baseCurrency)}` : 'Day by day'}
                </Text>
                {day && spentOn !== '0' && (
                  <Button
                    small
                    kind="link"
                    label="See that day"
                    onPress={() =>
                      navigate('Payments', { title: shortDay(day), from: day, to: day })
                    }
                  />
                )}
              </View>
              <Days
                key={month}
                month={month}
                days={spending.days}
                picked={day}
                onPick={setPicked}
              />
            </View>
          )}
        </View>
      )}
    </Card>
  );
}
