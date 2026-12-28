import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Pressable, Share, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { StatusBar } from 'expo-status-bar';
import BookOpenText from 'lucide-react-native/icons/book-open-text';
import Share2 from 'lucide-react-native/icons/share-2';
import X from 'lucide-react-native/icons/x';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  monthName,
  STORY_PAINT,
  storyOf,
  storyShare,
  type StoryFacts,
} from '@nestedflow/domain/finance';
import { ORIGIN, useApi } from '../api';
import { Nest } from '../art';
import { shiftMonth } from '../format';
import { feel, isCalm, Rise } from '../motion';
import { celebrate } from '../party';
import { useColors } from '../theme';
import { Button, Empty, IconButton, Loading, Notice, Text } from '../ui';

const EACH = 5000;

/** The month told over the whole screen: tap the right side to go on, the left to go back, hold to stay. */
export function StoryScreen() {
  const [month, setMonth] = useState('');
  const { data, error } = useApi<StoryFacts>(month ? `story?month=${month}` : 'story');
  const { goBack } = useNavigation();
  const colors = useColors();
  const { top, bottom } = useSafeAreaInsets();
  const slides = data ? storyOf(data) : [];

  if (!data || slides.length === 0) {
    return (
      <View
        style={{
          flex: 1,
          padding: 20,
          paddingTop: top + 12,
          backgroundColor: colors.surfaceSunken,
        }}
      >
        <View style={{ alignItems: 'flex-end' }}>
          <IconButton icon={X} label="Close" onPress={goBack} />
        </View>
        <View style={{ flex: 1, justifyContent: 'center' }}>
          {error ? (
            <Notice>{error}</Notice>
          ) : data ? (
            <Empty
              icon={BookOpenText}
              title="Nothing to tell yet"
              text="Add a payment or finish a task, and your month starts to have a story."
            />
          ) : (
            <Loading />
          )}
        </View>
      </View>
    );
  }
  return (
    <Telling
      key={data.month}
      facts={data}
      top={top}
      bottom={bottom}
      onClose={goBack}
      onBefore={() => setMonth(shiftMonth(data.month, -1))}
    />
  );
}

function Telling({
  facts,
  top,
  bottom,
  onClose,
  onBefore,
}: {
  facts: StoryFacts;
  top: number;
  bottom: number;
  onClose: () => void;
  onBefore: () => void;
}) {
  const colors = useColors();
  const slides = storyOf(facts);
  const [at, setAt] = useState(0);
  const [fill] = useState(() => new Animated.Value(0));
  const reached = useRef(0);
  const slide = slides[at]!;
  const last = at === slides.length - 1;
  const go = (by: number) => {
    feel.tick();
    setAt((n) => Math.min(slides.length - 1, Math.max(0, n + by)));
  };

  // Someone being read to, or who asked for less movement, turns the pages themselves.
  const [byHand, setByHand] = useState(isCalm);
  useEffect(() => {
    void AccessibilityInfo.isScreenReaderEnabled().then((on) => on && setByHand(true));
  }, []);

  const play = (from: number) =>
    Animated.timing(fill, {
      toValue: 1,
      duration: EACH * (1 - from),
      easing: Easing.linear,
      useNativeDriver: true,
    }).start(({ finished }) => finished && setAt((n) => Math.min(slides.length - 1, n + 1)));
  useEffect(() => {
    const listener = fill.addListener(({ value }) => void (reached.current = value));
    return () => fill.removeListener(listener);
  }, [fill]);
  useEffect(() => {
    reached.current = 0;
    fill.setValue(last || byHand ? 1 : 0);
    if (last) celebrate();
    else if (!byHand) play(0);
    return () => fill.stopAnimation();
    // `play` only closes over what is listed here.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [at, last, byHand, fill]);

  const hold = () => fill.stopAnimation();
  const letGo = () => {
    if (!last && !byHand) play(reached.current);
  };

  return (
    <View
      style={{ flex: 1, backgroundColor: STORY_PAINT[slide.key], paddingTop: top + 12 }}
      accessibilityViewIsModal
    >
      <StatusBar style="light" />
      <Nest />
      <View style={{ flexDirection: 'row', gap: 5, paddingHorizontal: 16 }} aria-hidden>
        {slides.map(({ key }, i) => (
          <View
            key={key}
            style={{
              flex: 1,
              height: 4,
              borderRadius: 2,
              overflow: 'hidden',
              backgroundColor: 'rgba(255, 255, 255, 0.3)',
            }}
          >
            {i <= at && (
              <Animated.View
                style={{
                  flex: 1,
                  backgroundColor: colors.slabInk,
                  transformOrigin: 'left',
                  transform: [{ scaleX: i < at ? 1 : fill }],
                }}
              />
            )}
          </View>
        ))}
      </View>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Next"
        onPress={() => go(1)}
        onPressIn={hold}
        onLongPress={hold} // So that letting go after a hold is not a tap.
        onPressOut={letGo}
        style={{ position: 'absolute', top: top + 80, right: 0, bottom: 0, width: '68%' }}
      />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Back"
        onPress={() => go(-1)}
        onPressIn={hold}
        onLongPress={hold} // So that letting go after a hold is not a tap.
        onPressOut={letGo}
        style={{ position: 'absolute', top: top + 80, left: 0, bottom: 0, width: '32%' }}
      />

      <View style={{ alignItems: 'flex-end', padding: 16 }}>
        <IconButton icon={X} label="Close" onSlab onPress={onClose} />
      </View>

      <View
        key={at}
        pointerEvents="none"
        accessibilityLiveRegion="polite"
        style={{ flex: 1, justifyContent: 'center', gap: 14, paddingHorizontal: 28 }}
      >
        <Rise>
          <Text size="heading" weight="medium" tone="slabInk" style={{ opacity: 0.9 }}>
            {slide.small}
          </Text>
        </Rise>
        <Rise order={3}>
          <Text
            weight="bold"
            tone="slabInk"
            numberOfLines={3}
            adjustsFontSizeToFit
            style={{ fontSize: 60, lineHeight: 66, letterSpacing: -2 }}
          >
            {slide.big}
          </Text>
        </Rise>
        <Rise order={6}>
          <Text size="heading" tone="slabInk" style={{ opacity: 0.9 }}>
            {slide.after}
          </Text>
        </Rise>
      </View>

      <View style={{ minHeight: 150, paddingHorizontal: 20, paddingBottom: bottom + 20, gap: 10 }}>
        {last && (
          <>
            <Button
              kind="slab"
              icon={Share2}
              label="Share it"
              onPress={() => void Share.share({ message: storyShare(facts, ORIGIN) })}
            />
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <Text size="small" tone="slabInk" style={{ flex: 1, opacity: 0.85 }}>
                What you share has no amounts of money in it.
              </Text>
              <Button
                small
                kind="slab"
                label={`See ${monthName(shiftMonth(facts.month, -1))}`}
                onPress={onBefore}
              />
            </View>
          </>
        )}
      </View>
    </View>
  );
}
