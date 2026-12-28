import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  ActivityIndicator,
  Alert,
  Animated,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  Text as NativeText,
  TextInput,
  View,
  type ScrollViewInstance,
  type TextInputProps,
  type TextProps,
  type ViewInstance,
} from 'react-native';
import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { useIsFocused, useNavigation } from '@react-navigation/native';
import Trash2 from 'lucide-react-native/icons/trash-2';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { api, ApiError, messageOf } from './api';
import { Nest, Tile, type Icon } from './art';
import { dayAfter, isoDay, money, shortDay } from './format';
import { feel, isCalm, Press, Rise } from './motion';
import { font, useColors, type Colors } from './theme';

type Tone =
  | 'textPrimary'
  | 'textSecondary'
  | 'textMuted'
  | 'accentBrand'
  | 'positive'
  | 'negative'
  | 'slabInk';

const SIZES = {
  small: { fontSize: 13, lineHeight: 18 },
  body: { fontSize: 16, lineHeight: 22 },
  heading: { fontSize: 19, lineHeight: 26, letterSpacing: -0.3 },
  title: { fontSize: 30, lineHeight: 36, letterSpacing: -0.6 },
  figure: { fontSize: 44, lineHeight: 52, letterSpacing: -1.6 },
};

export function Text({
  size = 'body',
  weight = 'regular',
  tone = 'textPrimary',
  style,
  ...rest
}: TextProps & { size?: keyof typeof SIZES; weight?: keyof typeof font; tone?: Tone }) {
  const colors = useColors();
  return (
    <NativeText
      style={[
        SIZES[size],
        { fontFamily: font[weight], color: colors[tone], fontVariant: ['tabular-nums'] },
        style,
      ]}
      {...rest}
    />
  );
}

/** Money with its direction in both a sign and a colour. */
/** Money in is green. Money out is ordinary ink, as most rows are that, and red only for a loss. */
export function Amount({
  minor,
  currency,
  plain,
  result,
}: {
  minor: string;
  currency: string;
  plain?: boolean;
  /** What a trade made or lost. */
  result?: boolean;
}) {
  const value = BigInt(minor);
  return (
    <Text
      weight="medium"
      tone={
        plain || value === 0n || (value < 0n && !result)
          ? 'textPrimary'
          : value > 0n
            ? 'positive'
            : 'negative'
      }
    >
      {money(minor, currency, plain || value === 0n ? undefined : 'always')}
    </Text>
  );
}

/** Room the floating tab bar takes at the bottom of a page. */
export const TAB_BAR = 96;

/**
 * A tab's page. With a `hero` it opens on a full-width cobalt block that holds the title and the
 * page's main figure, and the rest rises over it as a sheet. Pull down to refresh.
 */
export function Screen({
  title,
  eyebrow,
  onEyebrow,
  action,
  hero,
  scene = <Nest />,
  error,
  refreshing = false,
  onRefresh,
  children,
}: {
  title: string;
  /** A small line above the title. */
  eyebrow?: string;
  onEyebrow?: () => void;
  action?: ReactNode;
  hero?: ReactNode;
  /** What is drawn on the cobalt, in place of the app's own pattern. */
  scene?: ReactNode;
  error?: string | null;
  refreshing?: boolean;
  onRefresh?: () => void;
  children: ReactNode;
}) {
  const colors = useColors();
  const focused = useIsFocused();
  const { top, bottom } = useSafeAreaInsets();
  const onSlab = hero !== undefined;
  const [scrolled, setScrolled] = useState(false);
  return (
    <View style={{ flex: 1, backgroundColor: colors.surfaceSunken }}>
      {onSlab && focused && <StatusBar style="light" />}
      {/* Behind the page when it is pulled down. */}
      {onSlab && (
        <View
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            height: '45%',
            backgroundColor: colors.slab,
          }}
        />
      )}
      <ScrollView
        contentContainerStyle={{ flexGrow: 1 }}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        scrollEventThrottle={16}
        onScroll={(e) => setScrolled(e.nativeEvent.contentOffset.y > 8)}
        refreshControl={
          onRefresh && (
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              progressViewOffset={top}
              tintColor={onSlab ? colors.slabInk : colors.accentBrand}
              colors={[colors.accentBrand]}
            />
          )
        }
      >
        <View
          style={{
            paddingTop: top + 16,
            paddingHorizontal: 20,
            paddingBottom: onSlab ? 28 + SHEET : 0,
            gap: 20,
            backgroundColor: onSlab ? colors.slab : undefined,
          }}
        >
          {onSlab && scene}
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 12,
              minHeight: 48,
            }}
          >
            <View style={{ flexShrink: 1 }}>
              {eyebrow && (
                <Text
                  size="small"
                  weight="medium"
                  tone={onSlab ? 'slabInk' : 'textMuted'}
                  style={onSlab && { opacity: 0.85 }}
                  onPress={onEyebrow}
                  accessibilityRole={onEyebrow && 'button'}
                >
                  {eyebrow}
                </Text>
              )}
              <Text
                size={onSlab ? 'heading' : 'title'}
                weight={onSlab ? 'semibold' : 'bold'}
                tone={onSlab ? 'slabInk' : 'textPrimary'}
                accessibilityRole="header"
              >
                {title}
              </Text>
            </View>
            {action}
          </View>
          {hero}
        </View>
        <View
          style={{
            flexGrow: 1,
            marginTop: onSlab ? -SHEET : 0,
            borderTopLeftRadius: onSlab ? SHEET : 0,
            borderTopRightRadius: onSlab ? SHEET : 0,
            backgroundColor: colors.surfaceSunken,
            paddingTop: 24,
            paddingHorizontal: 16,
            paddingBottom: bottom + TAB_BAR,
            gap: 24,
          }}
        >
          {error && <Notice>{error}</Notice>}
          {children}
        </View>
      </ScrollView>
      {/* Keeps the clock readable over what scrolls up under it. */}
      {scrolled && (
        <View
          pointerEvents="none"
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            height: top,
            backgroundColor: onSlab ? colors.slab : colors.surfaceSunken,
          }}
        />
      )}
    </View>
  );
}
const SHEET = 28;

/** For a page's ScrollView: keeps the field being typed in above the keyboard. Android does it by itself. */
export function useFieldInView() {
  const scroll = useRef<ScrollViewInstance>(null);
  useEffect(() => {
    if (Platform.OS !== 'ios') return;
    const listener = Keyboard.addListener('keyboardDidShow', () => {
      const page = scroll.current;
      const inside = page?.getInnerViewRef();
      const field = TextInput.State.currentlyFocusedInput();
      if (!page || !inside || !field) return;
      page.getNativeScrollRef()?.measureInWindow((_x, top, _width, height) =>
        field.measureInWindow((_fx, y, _fw, tall) => {
          if (y >= top && y + tall <= top + height) return;
          field.measureLayout(
            inside,
            // Room above it for its label.
            (_lx, at) => page.scrollTo({ y: Math.max(0, at - 44) }),
            () => {}, // The field is on another page.
          );
        }),
      );
    });
    return () => listener.remove();
  }, []);
  return scroll;
}

/** Brings something that went wrong into sight, under the title and above the keyboard. */
const Show = createContext<((view: ViewInstance | null) => void) | null>(null);

/** A page opened on top of the tabs. The `footer` stays in reach above the keyboard. */
export function FormScreen({ children, footer }: { children: ReactNode; footer?: ReactNode }) {
  const colors = useColors();
  const { top, bottom } = useSafeAreaInsets();
  const scroll = useFieldInView();
  const [show] = useState(() => (view: ViewInstance | null) => {
    const inside = scroll.current?.getInnerViewRef();
    if (!view || !inside) return;
    view.measureLayout(
      inside,
      (_x, y) => scroll.current?.scrollTo({ y: Math.max(0, y - 20), animated: !isCalm() }),
      () => {}, // It has gone already.
    );
  });
  return (
    <KeyboardAvoidingView
      behavior="padding"
      // The page starts under the title bar, so the keyboard covers less of it than it thinks.
      keyboardVerticalOffset={top + (Platform.OS === 'ios' ? 44 : 56)}
      style={{ flex: 1, backgroundColor: colors.surfaceSunken }}
    >
      <ScrollView
        ref={scroll}
        contentContainerStyle={{ padding: 20, paddingBottom: footer ? 24 : bottom + 24, gap: 24 }}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <Show.Provider value={show}>{children}</Show.Provider>
      </ScrollView>
      {footer && (
        <View
          style={{ paddingHorizontal: 20, paddingTop: 12, paddingBottom: bottom + 16, gap: 10 }}
        >
          {footer}
        </View>
      )}
    </KeyboardAvoidingView>
  );
}

/** Something to know. What went wrong is scrolled to, or it could sit out of sight above. */
export function Notice({
  children,
  tone = 'negative',
}: {
  children: ReactNode;
  tone?: 'negative' | 'accentBrand';
}) {
  const colors = useColors();
  const show = useContext(Show);
  const self = useRef<ViewInstance>(null);
  return (
    <View
      ref={self}
      accessibilityRole="alert"
      onLayout={() => tone === 'negative' && show?.(self.current)}
      style={{
        backgroundColor: tone === 'negative' ? colors.negativeSoft : colors.accentSoft,
        borderRadius: 16,
        padding: 16,
      }}
    >
      <Text size="small" tone={tone} weight="medium">
        {children}
      </Text>
    </View>
  );
}

/** The soft lift under everything that sits on the page. Not seen on black, where the lighter surface does the work. */
export const LIFT = {
  boxShadow: '0px 1px 2px rgba(20, 28, 60, 0.05), 0px 10px 28px rgba(20, 28, 60, 0.06)',
};

export function Card({
  title,
  action,
  order,
  children,
}: {
  title?: string;
  action?: ReactNode;
  /** Its place among the cards that rise into the page together. */
  order?: number;
  children: ReactNode;
}) {
  const colors = useColors();
  return (
    <Rise order={order} style={{ gap: 12 }}>
      {title && (
        <View
          style={{
            flexDirection: 'row',
            justifyContent: 'space-between',
            alignItems: 'center',
            minHeight: 28,
            paddingHorizontal: 4,
          }}
        >
          <Text size="heading" weight="semibold" accessibilityRole="header">
            {title}
          </Text>
          {action}
        </View>
      )}
      <View style={[{ backgroundColor: colors.surfaceRaised, borderRadius: 22 }, LIFT]}>
        <View style={{ borderRadius: 22, overflow: 'hidden' }}>{children}</View>
      </View>
    </Rise>
  );
}

/** The figure that matters most on a page, for a `hero`. */
export function Figure({
  label,
  value,
  children,
}: {
  label: string;
  value: string;
  children?: ReactNode;
}) {
  return (
    <Rise style={{ gap: 2 }}>
      <Text size="small" weight="medium" tone="slabInk" style={{ opacity: 0.85 }}>
        {label}
      </Text>
      <Text size="figure" weight="bold" tone="slabInk" numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>
      {children}
    </Rise>
  );
}

/** Two or three smaller figures under the main one, side by side. */
export function FigureRow({ items }: { items: { label: string; value: string; icon?: Icon }[] }) {
  const { slabInk } = useColors();
  return (
    <View style={{ flexDirection: 'row', gap: 10, marginTop: 18 }}>
      {items.map(({ label, value, icon: Picture }) => (
        <View
          key={label}
          style={{ flex: 1, borderRadius: 18, padding: 14, gap: 4, overflow: 'hidden' }}
        >
          <View
            style={{
              position: 'absolute',
              top: 0,
              right: 0,
              bottom: 0,
              left: 0,
              backgroundColor: slabInk,
              opacity: 0.12,
            }}
          />
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            {Picture && <Picture size={15} color={slabInk} strokeWidth={2.5} />}
            <Text size="small" tone="slabInk" numberOfLines={1}>
              {label}
            </Text>
          </View>
          <Text weight="semibold" tone="slabInk" numberOfLines={1} adjustsFontSizeToFit>
            {value}
          </Text>
        </View>
      ))}
    </View>
  );
}

/** The things done most often on a page, as buttons side by side. */
export function Shortcuts({
  items,
}: {
  items: { icon: Icon; label: string; name?: string; onPress: () => void }[];
}) {
  const colors = useColors();
  return (
    <Rise style={{ flexDirection: 'row', gap: 10 }}>
      {items.map(({ icon, label, name = label, onPress }) => (
        <Press
          key={label}
          onPress={onPress}
          accessibilityRole="button"
          accessibilityLabel={name}
          style={[
            {
              flex: 1,
              alignItems: 'center',
              gap: 8,
              paddingVertical: 14,
              paddingHorizontal: 4,
              borderRadius: 22,
              backgroundColor: colors.surfaceRaised,
            },
            LIFT,
          ]}
        >
          <Tile icon={icon} size={40} />
          <Text size="small" weight="semibold" numberOfLines={1} maxFontSizeMultiplier={1.3}>
            {label}
          </Text>
        </Press>
      ))}
    </Rise>
  );
}

export function Row({
  title,
  detail,
  left,
  right,
  first,
  onPress,
  done,
  checked,
}: {
  title: string;
  detail?: string;
  left?: ReactNode;
  right?: ReactNode;
  first?: boolean;
  onPress?: () => void;
  done?: boolean;
  /** For a row that is ticked by a press. */
  checked?: boolean;
}) {
  const colors = useColors();
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={checked !== undefined ? 'checkbox' : onPress ? 'button' : undefined}
      accessibilityState={checked === undefined ? undefined : { checked, disabled: !onPress }}
      android_ripple={{ color: colors.borderSubtle }}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: 14,
        minHeight: 68,
        paddingHorizontal: 16,
        paddingVertical: 12,
        backgroundColor: pressed && Platform.OS === 'ios' ? colors.surfaceOverlay : undefined,
      })}
    >
      {left}
      <View
        style={{
          flex: 1,
          alignSelf: 'stretch',
          flexDirection: 'row',
          alignItems: 'center',
          gap: 14,
        }}
      >
        {!first && (
          <View
            style={{
              position: 'absolute',
              top: -12,
              right: 0,
              left: 0,
              height: 1,
              backgroundColor: colors.borderSubtle,
              opacity: 0.7,
            }}
          />
        )}
        <View style={{ flex: 1, gap: 2 }}>
          <Text
            weight="medium"
            numberOfLines={2}
            tone={done ? 'textMuted' : 'textPrimary'}
            style={done && { textDecorationLine: 'line-through' }}
          >
            {title}
          </Text>
          {detail ? (
            <Text size="small" tone="textMuted">
              {detail}
            </Text>
          ) : null}
        </View>
        {right}
      </View>
    </Pressable>
  );
}

export function Empty({
  icon: Picture,
  title,
  text,
  children,
}: {
  icon?: Icon;
  title: string;
  text: string;
  children?: ReactNode;
}) {
  const colors = useColors();
  return (
    <View style={{ padding: 24, gap: 6, alignItems: 'center' }}>
      {Picture && (
        <View
          style={{
            width: 64,
            height: 64,
            borderRadius: 22,
            marginBottom: 10,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: colors.accentSoft,
          }}
        >
          <Picture size={28} color={colors.accentBrand} strokeWidth={1.75} />
        </View>
      )}
      <Text size="heading" weight="semibold" style={{ textAlign: 'center' }}>
        {title}
      </Text>
      <Text size="small" tone="textSecondary" style={{ textAlign: 'center', maxWidth: 280 }}>
        {text}
      </Text>
      {children && <View style={{ marginTop: 14, alignSelf: 'stretch' }}>{children}</View>}
    </View>
  );
}

/** The shape of what is coming, breathing until it arrives. */
export function Loading({ rows = 3 }: { rows?: number }) {
  const { surfaceOverlay } = useColors();
  const [glow] = useState(() => new Animated.Value(1));
  useEffect(() => {
    if (isCalm()) return;
    const step = (toValue: number) =>
      Animated.timing(glow, { toValue, duration: 700, useNativeDriver: true });
    const breathing = Animated.loop(Animated.sequence([step(0.45), step(1)]));
    breathing.start();
    return () => breathing.stop();
  }, [glow]);
  const bar = { height: 12, borderRadius: 6, backgroundColor: surfaceOverlay };
  return (
    <Animated.View
      accessibilityLabel="Loading"
      accessibilityRole="progressbar"
      style={{ padding: 16, gap: 22, opacity: glow }}
    >
      {Array.from({ length: rows }, (_, i) => (
        <View key={i} style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
          <View
            style={{ width: 44, height: 44, borderRadius: 15, backgroundColor: surfaceOverlay }}
          />
          <View style={{ flex: 1, gap: 8 }}>
            <View style={[bar, { width: '55%' }]} />
            <View style={[bar, { width: '32%', height: 9 }]} />
          </View>
        </View>
      ))}
    </Animated.View>
  );
}

const BUTTON: Record<string, [background: keyof Colors | null, ink: keyof Colors]> = {
  primary: ['accentBrand', 'accentContrast'],
  secondary: ['surfaceOverlay', 'textPrimary'],
  danger: ['negativeSoft', 'negative'],
  link: [null, 'accentBrand'],
  slab: ['slabInk', 'slab'],
  slabLink: [null, 'slabInk'],
};

export function Button({
  label,
  onPress,
  kind = 'primary',
  busy,
  small,
  icon: Picture,
}: {
  label: string;
  onPress: () => void;
  /** `slab` is the white button for use on cobalt. */
  kind?: 'primary' | 'secondary' | 'danger' | 'link' | 'slab' | 'slabLink';
  busy?: boolean;
  small?: boolean;
  icon?: Icon;
}) {
  const colors = useColors();
  const [background, ink] = BUTTON[kind]!;
  return (
    <Press
      onPress={onPress}
      disabled={busy}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ busy, disabled: busy }}
      hitSlop={small ? 8 : 0}
      style={{
        minHeight: small ? 40 : 56,
        paddingHorizontal: small ? (background ? 16 : 4) : 24,
        borderRadius: 28,
        flexDirection: 'row',
        gap: 8,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: background ? colors[background] : 'transparent',
        opacity: busy ? 0.75 : 1,
      }}
    >
      {busy ? (
        <ActivityIndicator color={colors[ink]} />
      ) : (
        Picture && <Picture size={small ? 17 : 20} color={colors[ink]} strokeWidth={2.25} />
      )}
      <NativeText
        style={{ fontFamily: font.semibold, fontSize: small ? 14 : 16, color: colors[ink] }}
      >
        {label}
      </NativeText>
    </Press>
  );
}

/** The small red button at the foot of a page, which asks once more. */
export function DeleteButton({ what, name, path }: { what: string; name: string; path: string }) {
  const { goBack } = useNavigation();
  return (
    <View style={{ alignSelf: 'center' }}>
      <Button
        small
        kind="danger"
        label={`Delete ${what}`}
        icon={Trash2}
        onPress={() =>
          Alert.alert(`Delete this ${what}?`, name, [
            { text: 'Keep', style: 'cancel' },
            {
              text: 'Delete',
              style: 'destructive',
              onPress: () =>
                void api('DELETE', path).then(goBack, (e) =>
                  Alert.alert('Not deleted', messageOf(e)),
                ),
            },
          ])
        }
      />
    </View>
  );
}

/** A round button that is only a picture; the label is for screen readers. */
export function IconButton({
  icon: Picture,
  label,
  onPress,
  onSlab,
}: {
  icon: Icon;
  label: string;
  onPress: () => void;
  onSlab?: boolean;
}) {
  const colors = useColors();
  return (
    <Press
      onPress={onPress}
      sink={0.92}
      hitSlop={4}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={[
        {
          width: 44,
          height: 44,
          borderRadius: 22,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: onSlab ? colors.slabInk : colors.surfaceRaised,
        },
        !onSlab && LIFT,
      ]}
    >
      <Picture size={20} color={onSlab ? colors.slab : colors.textPrimary} strokeWidth={2.25} />
    </Press>
  );
}

export function Field({
  label,
  error,
  hint,
  style,
  ...input
}: TextInputProps & { label: string; error?: string; hint?: string }) {
  const colors = useColors();
  const [focused, setFocused] = useState(false);
  const show = useContext(Show);
  const self = useRef<ViewInstance>(null);
  return (
    <View ref={self} style={{ gap: 8 }}>
      <Text size="small" weight="medium" tone="textSecondary">
        {label}
      </Text>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={colors.textMuted}
        cursorColor={colors.accentBrand}
        selectionColor={colors.accentBrand}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        style={[
          {
            minHeight: 56,
            borderRadius: 18,
            borderWidth: focused || error ? 2 : 1,
            borderColor: error
              ? colors.negative
              : focused
                ? colors.accentBrand
                : colors.borderStrong,
            paddingHorizontal: focused || error ? 17 : 18,
            backgroundColor: colors.surfaceRaised,
            color: colors.textPrimary,
            fontFamily: font.regular,
            fontSize: 16,
          },
          style,
        ]}
        {...input}
      />
      {(error ?? hint) && (
        <Text
          key={error}
          size="small"
          tone={error ? 'negative' : 'textMuted'}
          accessibilityRole={error ? 'alert' : undefined}
          onLayout={error ? () => show?.(self.current) : undefined}
        >
          {error ?? hint}
        </Text>
      )}
    </View>
  );
}

/** Pick one of a few, all in view. */
export function Choice<T extends string>({
  label,
  value,
  options,
  few = options.length,
  many,
  onChange,
}: {
  label?: string;
  value: T;
  /** For picking several: those already picked, in place of `value`. */
  many?: T[];
  options: { value: T; label: string; icon?: Icon }[];
  /** How many to show before "Show all". The chosen one always shows. */
  few?: number;
  onChange: (value: T) => void;
}) {
  const colors = useColors();
  const [all, setAll] = useState(options.length <= few + 1);
  return (
    <View
      style={{ gap: 10 }}
      accessibilityRole={many ? undefined : 'radiogroup'}
      accessibilityLabel={label}
    >
      {label && (
        <Text size="small" weight="medium" tone="textSecondary">
          {label}
        </Text>
      )}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {options.map(({ value: option, label: name, icon: Picture }, i) => {
          const on = many ? many.includes(option) : option === value;
          if (!all && !on && i >= few) return null;
          const ink = on ? colors.accentContrast : colors.textSecondary;
          return (
            <Press
              key={option}
              onPress={() => {
                feel.tick();
                onChange(option);
              }}
              accessibilityRole={many ? 'checkbox' : 'radio'}
              accessibilityLabel={name}
              accessibilityState={{ checked: on }}
              style={{
                minHeight: 44,
                flexDirection: 'row',
                gap: 7,
                alignItems: 'center',
                paddingHorizontal: 16,
                borderRadius: 22,
                backgroundColor: on ? colors.accentBrand : colors.surfaceRaised,
              }}
            >
              {Picture && <Picture size={16} color={ink} strokeWidth={2.25} />}
              <Text size="small" weight={on ? 'semibold' : 'medium'} style={{ color: ink }}>
                {name}
              </Text>
            </Press>
          );
        })}
        {!all && <Button small kind="link" label="Show all" onPress={() => setAll(true)} />}
      </View>
    </View>
  );
}

/** Two or three sides of one switch, with a thumb that slides to the chosen one. */
export function Segments<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
}) {
  const colors = useColors();
  const at = options.findIndex((option) => option.value === value);
  const [width, setWidth] = useState(0);
  const [thumb] = useState(() => new Animated.Value(at));
  useEffect(() => {
    if (isCalm()) thumb.setValue(at);
    else
      Animated.spring(thumb, {
        toValue: at,
        speed: 22,
        bounciness: 3,
        useNativeDriver: true,
      }).start();
  }, [thumb, at]);
  const each = (width - 8) / options.length;
  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel={label}
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      style={{
        flexDirection: 'row',
        padding: 4,
        borderRadius: 26,
        backgroundColor: colors.surfaceRaised,
      }}
    >
      {width > 0 && (
        <Animated.View
          style={{
            position: 'absolute',
            top: 4,
            bottom: 4,
            left: 4,
            width: each,
            borderRadius: 22,
            backgroundColor: colors.accentBrand,
            transform: [{ translateX: Animated.multiply(thumb, each) }],
          }}
        />
      )}
      {options.map((option) => (
        <Pressable
          key={option.value}
          onPress={() => {
            feel.tick();
            onChange(option.value);
          }}
          accessibilityRole="radio"
          accessibilityLabel={option.label}
          accessibilityState={{ checked: option.value === value }}
          style={{ flex: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center' }}
        >
          <Text
            size="small"
            weight="semibold"
            style={{ color: option.value === value ? colors.accentContrast : colors.textSecondary }}
          >
            {option.label}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}

/** Today and the day next to it in one tap, any other from the phone's own calendar. */
export function DayField({
  label,
  value,
  onChange,
  ahead,
}: {
  label: string;
  value: string;
  onChange: (day: string) => void;
  /** For something still to come. Otherwise only days that have been can be picked. */
  ahead?: boolean;
}) {
  const today = isoDay();
  const near = dayAfter(today, ahead ? 1 : -1);
  const [picking, setPicking] = useState(false);
  const [y = 0, m = 1, d = 1] = value.split('-').map(Number);
  const picker = {
    value: new Date(y, m - 1, d),
    mode: 'date' as const,
    maximumDate: ahead ? undefined : new Date(),
    onValueChange: (_: unknown, date: Date) => onChange(isoDay(date)),
  };
  const other = value !== today && value !== near;
  return (
    <View style={{ gap: 8 }}>
      <Choice
        label={label}
        value={other ? 'other' : value}
        options={[
          { value: today, label: 'Today' },
          { value: near, label: shortDay(near) },
          { value: 'other', label: other ? shortDay(value) : 'Another day' },
        ]}
        onChange={(next) => {
          if (next !== 'other') onChange(next);
          else if (Platform.OS === 'android') DateTimePickerAndroid.open(picker);
          else setPicking(true);
        }}
      />
      {picking && <DateTimePicker {...picker} display="inline" />}
    </View>
  );
}

/** Runs one save at a time, and keeps what went wrong next to the field it is about. */
export function useSave() {
  const running = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);

  const save = useCallback(async (work: () => Promise<unknown>) => {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    setError(null);
    try {
      await work();
    } catch (e) {
      setError(e instanceof ApiError ? e : new ApiError(messageOf(e)));
    } finally {
      running.current = false;
      setBusy(false);
    }
  }, []);

  return {
    busy,
    save,
    fail: setError,
    /** The message under one field. */
    at: (field: string) => (error?.field === field ? error.message : undefined),
    /** The message for the whole form: whatever none of the shown fields will show. */
    message: (...shown: string[]) =>
      error && !shown.includes(error.field ?? '') ? error.message : null,
  };
}
