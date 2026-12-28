import { useRef } from 'react';
import { Animated, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { sliceAt, type Slice } from '@nestedflow/domain/finance';
import { feel, useProgress } from './motion';
import { useTheme } from './theme';
import { Text } from './ui';

const SIZE = 248;
const WIDTH = 34;
const POP = 8;
const R = (SIZE - WIDTH - POP) / 2;
const ROUND = 2 * Math.PI * R;
const AnimatedCircle = Animated.createAnimatedComponent(Circle);

function Arc({
  slice: { from, share, look },
  alone,
  state,
}: {
  slice: Slice;
  alone: boolean;
  state: 'plain' | 'picked' | 'behind';
}) {
  const theme = useTheme();
  const out = useProgress(state === 'picked' ? 1 : 0, { duration: 180, native: false });
  const length = alone ? ROUND : Math.max(share * ROUND - 3, 1);
  return (
    <AnimatedCircle
      cx={SIZE / 2}
      cy={SIZE / 2}
      r={R}
      fill="none"
      stroke={look[theme].fill}
      strokeWidth={out.interpolate({ inputRange: [0, 1], outputRange: [WIDTH, WIDTH + POP] })}
      strokeOpacity={state === 'behind' ? 0.35 : 1}
      strokeDasharray={[length, ROUND]}
      strokeDashoffset={-from * ROUND}
    />
  );
}

/** Spending as a ring of colours. Tap a part, or slide a finger round it, to read it. */
export function Wheel({
  slices,
  picked,
  onPick,
  total,
  money,
}: {
  slices: Slice[];
  picked: Slice | undefined;
  onPick: (id: string | null) => void;
  total: string;
  money: (minor: string) => string;
}) {
  const theme = useTheme();
  const turned = useProgress(1, { duration: 700 });
  const finger = useRef({ x: 0, y: 0, sliding: false });
  const pick = (id: string | null) => {
    if (id === (picked?.id ?? null)) return;
    feel.tick();
    onPick(id);
  };
  const under = (x: number, y: number) => sliceAt(slices, x - SIZE / 2, y - SIZE / 2)?.id ?? null;
  const step = (by: number) => {
    const at = slices.findIndex((s) => s.id === picked?.id);
    pick(slices[(at + by + slices.length) % slices.length]?.id ?? null);
  };
  const amount = money(picked ? String(picked.spentMinor) : total);
  const percent = picked && Math.round(picked.share * 100);

  return (
    <View
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel="Spending wheel"
      accessibilityValue={{
        text: picked ? `${picked.name}, ${amount}, ${percent}%` : `All of it, ${amount}`,
      }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(e) => step(e.nativeEvent.actionName === 'increment' ? 1 : -1)}
      onStartShouldSetResponder={() => true}
      // Going round the wheel is ours; up and down still scrolls the page.
      onResponderTerminationRequest={() => !finger.current.sliding}
      onResponderGrant={({ nativeEvent: e }) => {
        finger.current = { x: e.pageX, y: e.pageY, sliding: false };
      }}
      onResponderMove={({ nativeEvent: e }) => {
        const across = Math.abs(e.pageX - finger.current.x);
        if (across > 8 && across > Math.abs(e.pageY - finger.current.y)) {
          finger.current.sliding = true;
        }
        if (finger.current.sliding) pick(under(e.locationX, e.locationY));
      }}
      onResponderRelease={({ nativeEvent: e }) => {
        if (finger.current.sliding) return;
        const id = under(e.locationX, e.locationY);
        const inHole = Math.hypot(e.locationX - SIZE / 2, e.locationY - SIZE / 2) < R - WIDTH / 2;
        pick(inHole || id === picked?.id ? null : id);
      }}
      style={{
        width: SIZE,
        height: SIZE,
        alignSelf: 'center',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Animated.View
        // The finger's place is measured on the wheel, not on what is drawn.
        pointerEvents="none"
        style={{
          position: 'absolute',
          transform: [
            {
              rotate: turned.interpolate({
                inputRange: [0, 1],
                outputRange: ['-210deg', '-90deg'],
              }),
            },
            { scale: turned.interpolate({ inputRange: [0, 1], outputRange: [0.8, 1] }) },
          ],
        }}
      >
        <Svg width={SIZE} height={SIZE}>
          {slices.map((slice) => (
            <Arc
              key={slice.id}
              slice={slice}
              alone={slices.length === 1}
              state={!picked ? 'plain' : slice.id === picked.id ? 'picked' : 'behind'}
            />
          ))}
        </Svg>
      </Animated.View>
      <View pointerEvents="none" style={{ width: 2 * R - WIDTH - 24, alignItems: 'center' }}>
        <Text
          weight="semibold"
          numberOfLines={2}
          maxFontSizeMultiplier={1.2}
          style={[{ textAlign: 'center' }, picked && { color: picked.look[theme].word }]}
        >
          {picked?.name ?? 'All of it'}
        </Text>
        <Text
          size="title"
          weight="bold"
          numberOfLines={1}
          adjustsFontSizeToFit
          maxFontSizeMultiplier={1.1}
        >
          {amount}
        </Text>
        {picked && (
          <Text size="small" tone="textMuted" maxFontSizeMultiplier={1.2}>
            {percent}% of the month
          </Text>
        )}
      </View>
    </View>
  );
}
