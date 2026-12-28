import type { ComponentType } from 'react';
import { Animated, Text, View } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import Banknote from 'lucide-react-native/icons/banknote';
import BookOpen from 'lucide-react-native/icons/book-open';
import Bus from 'lucide-react-native/icons/bus';
import Clapperboard from 'lucide-react-native/icons/clapperboard';
import Fuel from 'lucide-react-native/icons/fuel';
import GraduationCap from 'lucide-react-native/icons/graduation-cap';
import HeartPulse from 'lucide-react-native/icons/heart-pulse';
import House from 'lucide-react-native/icons/house';
import Landmark from 'lucide-react-native/icons/landmark';
import Plane from 'lucide-react-native/icons/plane';
import ReceiptText from 'lucide-react-native/icons/receipt-text';
import Repeat from 'lucide-react-native/icons/repeat';
import ShieldCheck from 'lucide-react-native/icons/shield-check';
import ShoppingBag from 'lucide-react-native/icons/shopping-bag';
import ShoppingBasket from 'lucide-react-native/icons/shopping-basket';
import Store from 'lucide-react-native/icons/store';
import TrendingUp from 'lucide-react-native/icons/trending-up';
import Users from 'lucide-react-native/icons/users';
import Utensils from 'lucide-react-native/icons/utensils';
import Wallet from 'lucide-react-native/icons/wallet';
import { brandLook, type Paint } from '@nestedflow/domain/finance';
import { useProgress } from './motion';
import { font, useColors, useTheme, type Colors } from './theme';

export type Icon = ComponentType<{ size?: number; color?: string; strokeWidth?: number }>;

/** The name the server gives each kind of spending, as a picture. */
const CATEGORY: Record<string, Icon> = {
  Cash: Banknote,
  Subscriptions: Repeat,
  Groceries: ShoppingBasket,
  Fuel,
  Travel: Plane,
  Food: Utensils,
  Transport: Bus,
  Books: BookOpen,
  Shopping: ShoppingBag,
  Bills: ReceiptText,
  'Bank charges': Landmark,
  Rent: House,
  Health: HeartPulse,
  Entertainment: Clapperboard,
  Education: GraduationCap,
  'Local shops': Store,
  'Friends & family': Users,
  Insurance: ShieldCheck,
  Investments: TrendingUp,
  'EMI & loans': Landmark,
};
export const categoryIcon = (name?: string): Icon => CATEGORY[name ?? ''] ?? Wallet;

const TONES = ['accentBrand', 'positive', 'warning', 'accentHabits', 'accentTrading'] as const;
/** The same name always has the same colour. */
export const toneOf = (name: string): keyof Colors =>
  TONES[
    [...name.toLowerCase()].reduce((n, c) => (n * 31 + c.codePointAt(0)!) % 9973, 7) % TONES.length
  ]!;

/**
 * A picture on a soft square, or a name's first letter: what a row is about, at a glance.
 * A brand's letter is on the colour people know it by.
 */
export function Tile({
  icon: Picture,
  letterOf,
  tone = 'accentBrand',
  soft = tone === 'accentBrand' ? 'accentSoft' : undefined,
  size = 44,
  look: own,
}: ({ icon: Icon; letterOf?: undefined } | { icon?: undefined; letterOf: string }) & {
  tone?: keyof Colors;
  /** Left out, it is a wash of the tone. */
  soft?: keyof Colors;
  size?: number;
  /** Colours of its own, drawn solid. */
  look?: Paint;
}) {
  const colors = useColors();
  const theme = useTheme();
  const look = own ?? brandLook(letterOf ?? '')?.[theme];
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size * 0.34,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor:
          look?.fill ?? (soft ? colors[soft] : colors[tone].replace(/[\d.]+\)$/, '0.12)')),
      }}
    >
      {Picture ? (
        <Picture size={size * 0.46} color={look?.ink ?? colors[tone]} strokeWidth={2} />
      ) : (
        <Text
          aria-hidden
          allowFontScaling={false}
          style={{
            fontFamily: font.semibold,
            fontSize: size * 0.42,
            color: look?.ink ?? colors[tone],
          }}
        >
          {[...(letterOf ?? '').trim()][0]?.toUpperCase()}
        </Text>
      )}
    </View>
  );
}

/** The app's mark, in white for use on cobalt or in the theme's colours. */
export function Mark({ size = 56, onSlab }: { size?: number; onSlab?: boolean }) {
  const colors = useColors();
  const ink = onSlab ? colors.slabInk : colors.textPrimary;
  const lines = { fill: 'none', strokeLinecap: 'round', strokeLinejoin: 'round' } as const;
  return (
    <Svg width={size} height={size} viewBox="10 10 44 44">
      <Rect
        x={13}
        y={13}
        width={38}
        height={38}
        rx={11}
        {...lines}
        strokeWidth={3}
        stroke={ink}
        strokeOpacity={0.45}
      />
      <Rect
        x={22}
        y={22}
        width={20}
        height={20}
        rx={6}
        {...lines}
        strokeWidth={3}
        stroke={ink}
        strokeOpacity={0.75}
      />
      <Path
        d="M14 44c8 0 10-24 18-24s10 24 18 24"
        {...lines}
        strokeWidth={4.5}
        stroke={onSlab ? colors.slabInk : colors.accentBrand}
      />
    </Svg>
  );
}

/** The mark's nested squares, grown until only their corners show: the pattern on every cobalt block. */
export function Nest() {
  const { slabInk } = useColors();
  return (
    <View
      pointerEvents="none"
      style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, overflow: 'hidden' }}
    >
      <Svg
        width={420}
        height={420}
        viewBox="0 0 420 420"
        style={{ position: 'absolute', top: -120, right: -170 }}
      >
        {[0, 1, 2, 3, 4, 5].map((n) => {
          const inset = 12 + n * 34;
          return (
            <Rect
              key={n}
              x={inset}
              y={inset}
              width={420 - inset * 2}
              height={420 - inset * 2}
              rx={120 - n * 18}
              fill="none"
              stroke={slabInk}
              strokeWidth={1.5}
              strokeOpacity={0.08 + n * 0.035}
            />
          );
        })}
      </Svg>
    </View>
  );
}

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

/** How much of a whole is done, from 0 to 1, drawn as a ring. */
export function Ring({
  share,
  size = 56,
  width = 6,
  onSlab,
  over,
  children,
}: {
  share: number;
  size?: number;
  width?: number;
  onSlab?: boolean;
  /** Past a limit, so it is drawn as a warning. */
  over?: boolean;
  children?: React.ReactNode;
}) {
  const colors = useColors();
  const ink = onSlab ? colors.slabInk : over ? colors.negative : colors.accentBrand;
  const r = (size - width) / 2;
  const round = 2 * Math.PI * r;
  const drawn = useProgress(Math.max(0, Math.min(1, share)), { duration: 900, native: false });
  const circle = { cx: size / 2, cy: size / 2, r, fill: 'none', strokeWidth: width };
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg
        width={size}
        height={size}
        style={{ position: 'absolute', transform: [{ rotate: '-90deg' }] }}
      >
        <Circle {...circle} stroke={ink} strokeOpacity={0.18} />
        <AnimatedCircle
          {...circle}
          stroke={ink}
          strokeLinecap="round"
          strokeDasharray={round}
          strokeDashoffset={drawn.interpolate({ inputRange: [0, 1], outputRange: [round, 0] })}
          strokeOpacity={share > 0 ? 1 : 0}
        />
      </Svg>
      {children}
    </View>
  );
}
