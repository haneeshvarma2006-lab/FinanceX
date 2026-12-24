import { useCallback, useRef, useState, type ReactNode } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  Text as NativeText,
  TextInput,
  View,
  type TextInputProps,
  type TextProps,
} from 'react-native';
import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ApiError, messageOf } from './api';
import { dayAfter, isoDay, money, shortDay } from './format';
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
  heading: { fontSize: 18, lineHeight: 24 },
  title: { fontSize: 30, lineHeight: 36, letterSpacing: -0.6 },
  figure: { fontSize: 36, lineHeight: 42, letterSpacing: -0.8 },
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
export function Amount({
  minor,
  currency,
  plain,
}: {
  minor: string;
  currency: string;
  plain?: boolean;
}) {
  const value = BigInt(minor);
  return (
    <Text
      weight="medium"
      tone={plain || value === 0n ? 'textPrimary' : value > 0n ? 'positive' : 'negative'}
    >
      {money(minor, currency, plain || value === 0n ? undefined : 'always')}
    </Text>
  );
}

/** A tab's page: big title, pull down to refresh. */
export function Screen({
  title,
  action,
  error,
  refreshing,
  onRefresh,
  children,
}: {
  title: string;
  action?: ReactNode;
  error?: string | null;
  refreshing: boolean;
  onRefresh: () => void;
  children: ReactNode;
}) {
  const colors = useColors();
  const { top } = useSafeAreaInsets();
  return (
    <ScrollView
      style={{ backgroundColor: colors.surfaceSunken }}
      contentContainerStyle={{
        paddingTop: top + 20,
        paddingBottom: 32,
        paddingHorizontal: 16,
        gap: 20,
      }}
      keyboardShouldPersistTaps="handled"
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={onRefresh}
          progressViewOffset={top}
          tintColor={colors.accentBrand}
          colors={[colors.accentBrand]}
        />
      }
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Text size="title" weight="bold" accessibilityRole="header" style={{ flexShrink: 1 }}>
          {title}
        </Text>
        {action}
      </View>
      {error && <Notice>{error}</Notice>}
      {children}
    </ScrollView>
  );
}

/** A page opened on top of the tabs, with room for the keyboard. */
export function FormScreen({ children }: { children: ReactNode }) {
  const colors = useColors();
  const { top, bottom } = useSafeAreaInsets();
  return (
    <KeyboardAvoidingView
      behavior="padding"
      // The page starts under the title bar, so the keyboard covers less of it than it thinks.
      keyboardVerticalOffset={top + (Platform.OS === 'ios' ? 44 : 56)}
      style={{ flex: 1, backgroundColor: colors.surfaceSunken }}
    >
      <ScrollView
        contentContainerStyle={{ padding: 16, paddingBottom: bottom + 24, gap: 20 }}
        keyboardShouldPersistTaps="handled"
      >
        {children}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

export function Notice({
  children,
  tone = 'negative',
}: {
  children: ReactNode;
  tone?: 'negative' | 'accentBrand';
}) {
  const colors = useColors();
  return (
    <View
      accessibilityRole="alert"
      style={{
        backgroundColor: tone === 'negative' ? colors.negativeSoft : colors.accentSoft,
        borderRadius: 12,
        padding: 14,
      }}
    >
      <Text size="small" tone={tone} weight="medium">
        {children}
      </Text>
    </View>
  );
}

export function Card({
  title,
  action,
  children,
}: {
  title?: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  const colors = useColors();
  return (
    <View style={{ gap: 8 }}>
      {title && (
        <View
          style={{
            flexDirection: 'row',
            justifyContent: 'space-between',
            alignItems: 'center',
            minHeight: 28,
          }}
        >
          <Text size="heading" weight="semibold" accessibilityRole="header">
            {title}
          </Text>
          {action}
        </View>
      )}
      <View
        style={{
          backgroundColor: colors.surfaceRaised,
          borderRadius: 12,
          borderWidth: 1,
          borderColor: colors.borderSubtle,
          overflow: 'hidden',
        }}
      >
        {children}
      </View>
    </View>
  );
}

/** The one solid block on a page, behind its most important figure. */
export function Slab({
  label,
  figure,
  children,
}: {
  label: string;
  figure: string;
  children?: ReactNode;
}) {
  const colors = useColors();
  return (
    <View style={{ backgroundColor: colors.slab, borderRadius: 16, padding: 20, gap: 4 }}>
      <Text size="small" weight="medium" tone="slabInk" style={{ opacity: 0.85 }}>
        {label}
      </Text>
      <Text size="figure" weight="bold" tone="slabInk" numberOfLines={1} adjustsFontSizeToFit>
        {figure}
      </Text>
      {children}
    </View>
  );
}

export function SlabPair({ items }: { items: [string, string][] }) {
  return (
    <View style={{ flexDirection: 'row', gap: 24, marginTop: 14 }}>
      {items.map(([label, value]) => (
        <View key={label} style={{ flexShrink: 1 }}>
          <Text size="small" tone="slabInk" style={{ opacity: 0.85 }}>
            {label}
          </Text>
          <Text weight="semibold" tone="slabInk">
            {value}
          </Text>
        </View>
      ))}
    </View>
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
}: {
  title: string;
  detail?: string;
  left?: ReactNode;
  right?: ReactNode;
  first?: boolean;
  onPress?: () => void;
  done?: boolean;
}) {
  const colors = useColors();
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      android_ripple={{ color: colors.borderSubtle }}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        minHeight: 60,
        paddingHorizontal: 16,
        paddingVertical: 10,
        borderTopWidth: first ? 0 : 1,
        borderTopColor: colors.borderSubtle,
        backgroundColor: pressed && Platform.OS === 'ios' ? colors.surfaceOverlay : undefined,
      })}
    >
      {left}
      <View style={{ flex: 1, gap: 1 }}>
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
    </Pressable>
  );
}

export function Empty({
  title,
  text,
  children,
}: {
  title: string;
  text: string;
  children?: ReactNode;
}) {
  return (
    <View style={{ padding: 20, gap: 6 }}>
      <Text weight="semibold">{title}</Text>
      <Text size="small" tone="textSecondary">
        {text}
      </Text>
      {children && <View style={{ marginTop: 10 }}>{children}</View>}
    </View>
  );
}

export function Loading() {
  return <ActivityIndicator color={useColors().accentBrand} style={{ padding: 24 }} />;
}

const BUTTON: Record<string, [background: keyof Colors | null, ink: keyof Colors]> = {
  primary: ['accentBrand', 'accentContrast'],
  secondary: ['surfaceOverlay', 'textPrimary'],
  danger: ['negativeSoft', 'negative'],
  link: [null, 'accentBrand'],
};

export function Button({
  label,
  onPress,
  kind = 'primary',
  busy,
  small,
  icon,
}: {
  label: string;
  onPress: () => void;
  kind?: 'primary' | 'secondary' | 'danger' | 'link';
  busy?: boolean;
  small?: boolean;
  icon?: ReactNode;
}) {
  const colors = useColors();
  const [background, ink] = BUTTON[kind]!;
  return (
    <Pressable
      onPress={onPress}
      disabled={busy}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ busy, disabled: busy }}
      hitSlop={small ? 8 : 0}
      style={({ pressed }) => ({
        minHeight: small ? 40 : 52,
        paddingHorizontal: small ? (background ? 14 : 0) : 20,
        borderRadius: 10,
        flexDirection: 'row',
        gap: 6,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: background ? colors[background] : 'transparent',
        opacity: pressed || busy ? 0.75 : 1,
      })}
    >
      {busy ? <ActivityIndicator color={colors[ink]} /> : icon}
      <NativeText
        style={{ fontFamily: font.semibold, fontSize: small ? 14 : 16, color: colors[ink] }}
      >
        {label}
      </NativeText>
    </Pressable>
  );
}

export function Field({
  label,
  error,
  hint,
  ...input
}: TextInputProps & { label: string; error?: string; hint?: string }) {
  const colors = useColors();
  const [focused, setFocused] = useState(false);
  return (
    <View style={{ gap: 6 }}>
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
        style={{
          minHeight: 52,
          borderRadius: 10,
          borderWidth: focused ? 2 : 1,
          borderColor: error ? colors.negative : focused ? colors.accentBrand : colors.borderStrong,
          paddingHorizontal: focused ? 13 : 14,
          backgroundColor: colors.surfaceRaised,
          color: colors.textPrimary,
          fontFamily: font.regular,
          fontSize: 16,
        }}
        {...input}
      />
      {(error ?? hint) && (
        <Text size="small" tone={error ? 'negative' : 'textMuted'}>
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
  onChange,
}: {
  label?: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
}) {
  const colors = useColors();
  return (
    <View style={{ gap: 6 }} accessibilityRole="radiogroup" accessibilityLabel={label}>
      {label && (
        <Text size="small" weight="medium" tone="textSecondary">
          {label}
        </Text>
      )}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {options.map((option) => {
          const on = option.value === value;
          return (
            <Pressable
              key={option.value}
              onPress={() => onChange(option.value)}
              accessibilityRole="radio"
              accessibilityLabel={option.label}
              accessibilityState={{ checked: on }}
              style={{
                minHeight: 44,
                justifyContent: 'center',
                paddingHorizontal: 14,
                borderRadius: 10,
                borderWidth: 1,
                borderColor: on ? colors.accentBrand : colors.borderSubtle,
                backgroundColor: on ? colors.accentSoft : colors.surfaceRaised,
              }}
            >
              <Text
                size="small"
                weight={on ? 'semibold' : 'medium'}
                tone={on ? 'accentBrand' : 'textSecondary'}
              >
                {option.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

/** Today and yesterday in one tap, any other past day from the phone's own calendar. */
export function DayField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (day: string) => void;
}) {
  const today = isoDay();
  const yesterday = dayAfter(today, -1);
  const [picking, setPicking] = useState(false);
  const [y = 0, m = 1, d = 1] = value.split('-').map(Number);
  const picker = {
    value: new Date(y, m - 1, d),
    mode: 'date' as const,
    maximumDate: new Date(),
    onValueChange: (_: unknown, date: Date) => onChange(isoDay(date)),
  };
  const other = value !== today && value !== yesterday;
  return (
    <View style={{ gap: 8 }}>
      <Choice
        label={label}
        value={other ? 'other' : value}
        options={[
          { value: today, label: 'Today' },
          { value: yesterday, label: 'Yesterday' },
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
