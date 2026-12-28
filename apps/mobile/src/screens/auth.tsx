import { use, useEffect, useRef, useState, type ReactNode } from 'react';
import {
  Animated,
  BackHandler,
  KeyboardAvoidingView,
  Linking,
  ScrollView,
  useWindowDimensions,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import ArrowLeft from 'lucide-react-native/icons/arrow-left';
import CalendarCheck from 'lucide-react-native/icons/calendar-check';
import ChartCandlestick from 'lucide-react-native/icons/chart-candlestick';
import Check from 'lucide-react-native/icons/check';
import Eye from 'lucide-react-native/icons/eye';
import EyeOff from 'lucide-react-native/icons/eye-off';
import HandCoins from 'lucide-react-native/icons/hand-coins';
import Wallet from 'lucide-react-native/icons/wallet';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path, Rect } from 'react-native-svg';
import { api, ApiError, DEVICE, ORIGIN, type Session } from '../api';
import { Mark, Nest, type Icon } from '../art';
import { isRealDay, toIsoDate, typedDate } from '../format';
import { GoogleMark, useGoogle } from '../google';
import { feel, Press, Rise, useProgress } from '../motion';
import { SessionContext } from '../session';
import { font, useColors } from '../theme';
import { BuyCheck } from './can-buy';
import { Button, Field, IconButton, Notice, Text, useFieldInView, useSave } from '../ui';

type Step = 'welcome' | 'try' | 'signIn' | 'about' | 'account';
const BEFORE = { try: 'welcome', signIn: 'welcome', about: 'welcome', account: 'about' } as const;
const FILL = { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 } as const;

export function AuthScreen() {
  const { signIn } = use(SessionContext)!;
  const colors = useColors();
  const [step, setStep] = useState<Step>('welcome');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [born, setBorn] = useState('');
  const [agreed, setAgreed] = useState(false);
  const form = useSave();
  const { fail } = form;
  const google = useGoogle(form.save, signIn);
  const creating = step !== 'signIn';

  const go = (next: Step) => {
    fail(null);
    setStep(next);
  };
  useEffect(() => {
    if (step === 'welcome') return;
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      fail(null);
      setStep(BEFORE[step]);
      return true;
    });
    return () => back.remove();
  }, [step, fail]);

  const next = () => {
    if (!name.trim()) fail(new ApiError('Tell us what to call you', 'displayName'));
    else if (born.length < 10)
      fail(new ApiError('Enter your date of birth as DD/MM/YYYY', 'dateOfBirth'));
    else if (isRealDay(born)) go('account');
  };

  const submit = () =>
    form.save(async () => {
      if (creating && !agreed) {
        throw new ApiError('Please accept the terms and privacy notice to continue');
      }
      try {
        await signIn(
          creating
            ? await api<Session>('POST', 'auth/sign-up', {
                displayName: name,
                email,
                password,
                dateOfBirth: toIsoDate(born),
                acceptedTerms: agreed,
                timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
                deviceName: DEVICE,
              })
            : await api<Session>('POST', 'auth/session', {
                email,
                password,
                deviceName: DEVICE,
              }),
        );
        feel.done();
      } catch (e) {
        // What is wrong is on the step before, so go back to where it can be put right.
        if (e instanceof ApiError && (e.field === 'displayName' || e.field === 'dateOfBirth')) {
          setStep('about');
        }
        throw e;
      }
    });

  if (step === 'welcome') {
    return (
      <Welcome
        onCreate={() => go('about')}
        onSignIn={() => go('signIn')}
        onTry={() => go('try')}
        onGoogle={google.available ? google.start : undefined}
        busy={form.busy}
        message={form.message()}
      />
    );
  }

  if (step === 'try') {
    return (
      <FormStep
        key={step}
        title="Can I buy it?"
        onBack={() => go('welcome')}
        failed={false}
        footer={<Button label="Create a free account" onPress={() => go('about')} />}
      >
        <BuyCheck currency="INR" />
        <Text size="small" tone="textMuted">
          What you type here stays on this phone. With an account it counts your bills for you.
        </Text>
      </FormStep>
    );
  }

  if (step === 'about') {
    const errors = [
      form.at('displayName'),
      // Said as soon as it is typed, not a step later.
      born.length === 10 && !isRealDay(born)
        ? 'That day does not exist. Type the day, then the month, then the year.'
        : form.at('dateOfBirth'),
    ];
    return (
      <FormStep
        key={step}
        title="Create your account"
        part={1}
        onBack={() => go('welcome')}
        failed={errors.some(Boolean)}
        footer={<Button label="Continue" onPress={next} />}
      >
        <Field
          label="Name"
          value={name}
          onChangeText={setName}
          autoComplete="name"
          error={errors[0]}
        />
        <Field
          label="Date of birth"
          value={born}
          onChangeText={(text) => setBorn(typedDate(text))}
          keyboardType="number-pad"
          placeholder="DD/MM/YYYY"
          hint="Day, month, year. Nested Flow is for people aged 18 and over."
          error={errors[1]}
        />
        <Button kind="link" label="I already have an account" onPress={() => go('signIn')} />
      </FormStep>
    );
  }

  const message = form.message('email', 'password');
  return (
    <FormStep
      key={step}
      title={creating ? 'Choose how you sign in' : 'Welcome back'}
      part={creating ? 2 : undefined}
      onBack={() => go(BEFORE[step])}
      failed={!!(form.at('email') ?? form.at('password'))}
      footer={
        <>
          {message && <Notice>{message}</Notice>}
          <Button
            label={creating ? 'Create account' : 'Sign in'}
            onPress={submit}
            busy={form.busy}
          />
        </>
      }
    >
      <Field
        label="Email"
        value={email}
        onChangeText={setEmail}
        autoComplete="email"
        keyboardType="email-address"
        autoCapitalize="none"
        autoCorrect={false}
        error={form.at('email')}
      />
      <Password
        value={password}
        onChange={setPassword}
        autoComplete={creating ? 'new-password' : 'current-password'}
        error={form.at('password')}
      />
      {creating ? (
        <View style={{ gap: 4 }}>
          <Press
            onPress={() => {
              feel.tick();
              setAgreed(!agreed);
            }}
            accessibilityRole="checkbox"
            accessibilityLabel="I accept the terms and privacy notice"
            accessibilityState={{ checked: agreed }}
            style={{
              flexDirection: 'row',
              gap: 14,
              alignItems: 'center',
              minHeight: 60,
              padding: 16,
              borderRadius: 18,
              backgroundColor: agreed ? colors.accentSoft : colors.surfaceOverlay,
            }}
          >
            <View
              style={{
                width: 26,
                height: 26,
                borderRadius: 9,
                borderWidth: 2,
                alignItems: 'center',
                justifyContent: 'center',
                borderColor: agreed ? colors.accentBrand : colors.textMuted,
                backgroundColor: agreed ? colors.accentBrand : colors.surfaceRaised,
              }}
            >
              {agreed && <Check size={16} color={colors.accentContrast} strokeWidth={3} />}
            </View>
            <Text size="small" weight="medium" style={{ flex: 1 }}>
              I accept the terms and privacy notice
            </Text>
          </Press>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 20 }}>
            {(['terms', 'privacy'] as const).map((page) => (
              <Button
                key={page}
                small
                kind="link"
                label={page === 'terms' ? 'Read the terms' : 'Read the privacy notice'}
                onPress={() => void Linking.openURL(`${ORIGIN}/legal/${page}`)}
              />
            ))}
          </View>
        </View>
      ) : (
        <Button kind="link" label="Create an account" onPress={() => go('about')} />
      )}
    </FormStep>
  );
}

function Welcome({
  onCreate,
  onSignIn,
  onTry,
  onGoogle,
  busy,
  message,
}: {
  onCreate: () => void;
  onSignIn: () => void;
  /** The one thing that works before there is an account. */
  onTry: () => void;
  /** Missing while the server has no Google sign-in set up. */
  onGoogle?: () => void;
  busy: boolean;
  message: string | null;
}) {
  const colors = useColors();
  const { top, bottom } = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, backgroundColor: colors.slab }}>
      <StatusBar style="light" />
      <Nest />
      <ScrollView
        bounces={false}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ flexGrow: 1, paddingTop: top + 24, paddingHorizontal: 24 }}
      >
        <Rise style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <Mark size={40} onSlab />
          <Text size="heading" weight="semibold" tone="slabInk">
            Nested Flow
          </Text>
        </Rise>
        <Rise order={2} style={{ marginTop: 28, marginBottom: 36 }}>
          <Text
            weight="bold"
            tone="slabInk"
            accessibilityRole="header"
            style={{ fontSize: 34, lineHeight: 40, letterSpacing: -1 }}
          >
            Know before you spend
          </Text>
          <Text size="heading" tone="slabInk" style={{ opacity: 0.9, marginTop: 10 }}>
            Type a price. See if you can afford it.
          </Text>
        </Rise>
        <Cards />
      </ScrollView>
      <View
        style={{
          paddingHorizontal: 24,
          paddingTop: 24,
          paddingBottom: bottom + 12,
          gap: 4,
          backgroundColor: colors.slab,
        }}
      >
        {message && <Notice>{message}</Notice>}
        <Button kind="slab" label="Try it: can I buy it?" icon={HandCoins} onPress={onTry} />
        {onGoogle ? (
          <Button
            kind="slab"
            label="Continue with Google"
            icon={GoogleMark}
            busy={busy}
            onPress={onGoogle}
          />
        ) : null}
        <View style={{ flexDirection: 'row' }}>
          <SlabLink label="Create an account" onPress={onCreate} />
          <SlabLink label="Sign in" onPress={onSignIn} />
        </View>
      </View>
    </View>
  );
}

const SlabLink = ({ label, onPress }: { label: string; onPress: () => void }) => (
  <Press
    onPress={onPress}
    accessibilityRole="button"
    accessibilityLabel={label}
    style={{ flex: 1, minHeight: 52, alignItems: 'center', justifyContent: 'center' }}
  >
    <Text weight="semibold" tone="slabInk">
      {label}
    </Text>
  </Press>
);

const PEEK = 76;

/** Trades, tasks and money as three nested cards. Shapes only, so nothing here reads as a balance. */
function Cards() {
  const { slab, slabInk } = useColors();
  const drawn = useProgress(1, { delay: 750, duration: 900, native: false });
  const line = { fill: 'none', strokeLinecap: 'round', strokeLinejoin: 'round' } as const;
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{ flexGrow: 1, minHeight: 310, marginHorizontal: -24, overflow: 'hidden' }}
    >
      <NestedCard place={0} icon={ChartCandlestick} label="Trades">
        <Svg width={92} height={36} viewBox="0 0 92 36">
          {[
            [8, 14, 16, 8, 28],
            [27, 10, 12, 4, 26],
            [46, 14, 13, 9, 32],
            [65, 6, 15, 2, 26],
            [84, 3, 10, 0, 18],
          ].map(([x = 0, y = 0, height, from, to], i) => (
            <Path
              key={x}
              d={`M${x} ${from}V${to}M${x - 4} ${y}h8v${height}h-8z`}
              {...line}
              fill={i % 2 ? slabInk : slab}
              stroke={slabInk}
              strokeWidth={2}
            />
          ))}
        </Svg>
      </NestedCard>
      <NestedCard place={1} icon={CalendarCheck} label="Tasks">
        <Svg width={92} height={28} viewBox="0 0 92 28">
          {[1, 33, 65].map((x, i) => (
            <Rect
              key={x}
              x={x}
              y={1}
              width={26}
              height={26}
              rx={9}
              fill={i < 2 ? slabInk : 'none'}
              stroke={slabInk}
              strokeWidth={2}
            />
          ))}
          <Path d="M9 14l4 4 7-8M41 14l4 4 7-8" {...line} stroke={slab} strokeWidth={3} />
        </Svg>
      </NestedCard>
      <NestedCard place={2} icon={Wallet} label="Money">
        <View
          style={{
            ...FILL,
            top: PEEK,
            bottom: 22,
            flexDirection: 'row',
            gap: 10,
            paddingHorizontal: 22,
          }}
        >
          {[0.42, 0.66, 0.34, 0.8, 0.56, 1, 0.72].map((share, i) => (
            <View key={i} style={{ flex: 1, justifyContent: 'flex-end' }}>
              <Animated.View
                style={{
                  height: drawn.interpolate({
                    inputRange: [0, 1],
                    outputRange: ['0%', `${share * 100}%`],
                  }),
                  borderRadius: 10,
                  backgroundColor: slab,
                  opacity: share === 1 ? 1 : 0.16,
                }}
              />
            </View>
          ))}
        </View>
      </NestedCard>
    </View>
  );
}

/** One of the three, each wider and brighter than the one behind it. */
function NestedCard({
  place,
  icon: Picture,
  label,
  children,
}: {
  place: 0 | 1 | 2;
  icon: Icon;
  label: string;
  children: ReactNode;
}) {
  const { slab, slabInk } = useColors();
  const up = useProgress(1, { delay: 160 + place * 170, duration: 760 });
  const front = place === 2;
  const ink = front ? slab : slabInk;
  const inset = 24 + (2 - place) * 16;
  return (
    <Animated.View
      style={{
        position: 'absolute',
        top: place * PEEK + 2,
        bottom: 0,
        left: inset,
        right: inset,
        borderRadius: 28,
        overflow: 'hidden',
        backgroundColor: slab,
        transform: [
          { translateY: up.interpolate({ inputRange: [0, 0.7, 1], outputRange: [420, -10, 0] }) },
          {
            rotate: up.interpolate({
              inputRange: [0, 0.7, 1],
              outputRange: [place === 1 ? '-7deg' : '7deg', '0deg', '0deg'],
            }),
          },
        ],
      }}
    >
      <View style={{ ...FILL, backgroundColor: slabInk, opacity: [0.1, 0.2, 1][place] }} />
      <View
        style={{
          height: PEEK,
          flexDirection: 'row',
          alignItems: 'center',
          gap: 12,
          paddingHorizontal: 20,
        }}
      >
        <Picture size={24} color={ink} strokeWidth={2} />
        <Text weight="semibold" style={{ color: ink, flex: 1 }} numberOfLines={1}>
          {label}
        </Text>
        {!front && children}
      </View>
      {front && children}
    </Animated.View>
  );
}

/** A page of the form: its title on cobalt, the fields on a sheet, the button above the keyboard. */
function FormStep({
  title,
  part,
  onBack,
  failed,
  footer,
  children,
}: {
  title: string;
  part?: 1 | 2;
  onBack: () => void;
  failed: boolean;
  footer: ReactNode;
  children: ReactNode;
}) {
  const colors = useColors();
  const { top, bottom } = useSafeAreaInsets();
  const scroll = useFieldInView();
  const sheet = useRef(0);
  const up = useProgress(1, { duration: 460 });
  // Brings the fields into view when one of them has something to say.
  useEffect(() => {
    if (failed) scroll.current?.scrollTo({ y: sheet.current });
  }, [failed]);
  return (
    <View style={{ flex: 1, backgroundColor: colors.surfaceSunken }}>
      <StatusBar style="light" />
      <View style={{ ...FILL, bottom: '50%', backgroundColor: colors.slab }}>
        <Nest />
      </View>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          paddingTop: top + 12,
          paddingBottom: 8,
          paddingHorizontal: 20,
        }}
      >
        <IconButton icon={ArrowLeft} label="Back" onPress={onBack} onSlab />
        {part && (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Text size="small" weight="medium" tone="slabInk" style={{ marginRight: 6 }}>
              Step {part} of 2
            </Text>
            {[1, 2].map((n) => (
              <View
                key={n}
                style={{
                  width: 24,
                  height: 6,
                  borderRadius: 3,
                  backgroundColor: colors.slabInk,
                  opacity: n <= part ? 1 : 0.3,
                }}
              />
            ))}
          </View>
        )}
      </View>
      <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
        <ScrollView
          ref={scroll}
          contentContainerStyle={{ flexGrow: 1 }}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <Rise style={{ paddingHorizontal: 24, paddingTop: 20, paddingBottom: 28 }}>
            <Text size="title" weight="bold" tone="slabInk" accessibilityRole="header">
              {title}
            </Text>
          </Rise>
          <Animated.View
            onLayout={(e) => {
              sheet.current = e.nativeEvent.layout.y;
            }}
            style={{
              flexGrow: 1,
              gap: 22,
              paddingTop: 28,
              paddingBottom: 16,
              paddingHorizontal: 20,
              borderTopLeftRadius: 28,
              borderTopRightRadius: 28,
              backgroundColor: colors.surfaceSunken,
              transform: [
                { translateY: up.interpolate({ inputRange: [0, 1], outputRange: [70, 0] }) },
              ],
            }}
          >
            {children}
          </Animated.View>
        </ScrollView>
        <View
          style={{
            gap: 12,
            paddingHorizontal: 20,
            paddingTop: 12,
            paddingBottom: bottom + 16,
            backgroundColor: colors.surfaceSunken,
          }}
        >
          {footer}
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}

/** A password box with an eye to look at what was typed. */
export function Password({
  label = 'Password',
  value,
  onChange,
  error,
  ...input
}: {
  label?: string;
  value: string;
  onChange: (text: string) => void;
  autoComplete: 'new-password' | 'current-password' | 'off';
  autoFocus?: boolean;
  error?: string;
  hint?: string;
}) {
  const colors = useColors();
  const { fontScale } = useWindowDimensions();
  const [shown, setShown] = useState(false);
  const [focused, setFocused] = useState(false);
  const Picture = shown ? EyeOff : Eye;
  const strong = focused || !!error;
  return (
    <View>
      <Field
        label={label}
        value={value}
        onChangeText={onChange}
        {...input}
        autoCapitalize="none"
        autoCorrect={false}
        secureTextEntry={!shown}
        error={error}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        // Field's own look, with room at the end for the eye.
        style={{
          minHeight: 56,
          borderRadius: 18,
          borderWidth: strong ? 2 : 1,
          borderColor: error ? colors.negative : focused ? colors.accentBrand : colors.borderStrong,
          paddingLeft: strong ? 17 : 18,
          paddingRight: 56,
          backgroundColor: colors.surfaceRaised,
          color: colors.textPrimary,
          fontFamily: font.regular,
          fontSize: 16,
        }}
      />
      <Press
        onPress={() => setShown(!shown)}
        accessibilityRole="button"
        accessibilityLabel={shown ? 'Hide password' : 'Show password'}
        style={{
          position: 'absolute',
          // Under the label, which grows with the phone's text size.
          top: 18 * fontScale + 8,
          right: 4,
          width: 48,
          height: 56,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Picture size={21} color={colors.textMuted} strokeWidth={2} />
      </Press>
    </View>
  );
}
