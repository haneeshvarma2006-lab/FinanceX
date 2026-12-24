import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  AccessibilityInfo,
  Animated,
  Easing,
  Platform,
  Pressable,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import * as Haptics from 'expo-haptics';

let calm = false;
void AccessibilityInfo.isReduceMotionEnabled().then((on) => (calm = on));
AccessibilityInfo.addEventListener('reduceMotionChanged', (on) => (calm = on));
/** Whether the person asked their phone for less movement. */
export const isCalm = () => calm;

const buzz = (android: Haptics.AndroidHaptics, ios: () => Promise<void>) => {
  // On Android this is the keyboard's own tick: it needs no permission and follows the phone's setting.
  if (Platform.OS === 'android') void Haptics.performAndroidHapticsAsync(android).catch(() => {});
  if (Platform.OS === 'ios') void ios().catch(() => {});
};
export const feel = {
  /** A choice moved. */
  tick: () => buzz(Haptics.AndroidHaptics.Segment_Tick, () => Haptics.selectionAsync()),
  /** Something was finished or saved. */
  done: () => buzz(Haptics.AndroidHaptics.Confirm, () => Haptics.notificationAsync()),
};

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

/** A Pressable that gives a little under the finger. */
export function Press({
  style,
  sink = 0.97,
  onPressIn,
  onPressOut,
  ...rest
}: Omit<PressableProps, 'style'> & { style?: StyleProp<ViewStyle>; sink?: number }) {
  const scale = useRef(new Animated.Value(1)).current;
  const to = (toValue: number) =>
    Animated.spring(scale, { toValue, speed: 40, bounciness: 4, useNativeDriver: true }).start();
  return (
    <AnimatedPressable
      {...rest}
      onPressIn={(e) => {
        if (!calm) to(sink);
        onPressIn?.(e);
      }}
      onPressOut={(e) => {
        to(1);
        onPressOut?.(e);
      }}
      style={[style, { transform: [{ scale }] }]}
    />
  );
}

/** Comes up into place once, the later `order`s a moment after the first. */
export function Rise({
  order = 0,
  style,
  children,
}: {
  order?: number;
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
}) {
  const shown = useProgress(1, { delay: Math.min(order, 8) * 55, duration: 420 });
  return (
    <Animated.View
      style={[
        style,
        {
          opacity: shown,
          transform: [
            { translateY: shown.interpolate({ inputRange: [0, 1], outputRange: [14, 0] }) },
          ],
        },
      ]}
    >
      {children}
    </Animated.View>
  );
}

/**
 * A value that glides from 0 to `target`, and on to each new target. `native: false` is for
 * widths, heights and drawing; everything else runs off the main thread.
 */
export function useProgress(
  target: number,
  { delay = 0, duration = 600, native = true } = {},
): Animated.Value {
  const [value] = useState(() => new Animated.Value(calm ? target : 0));
  useEffect(() => {
    if (calm) {
      value.setValue(target);
      return;
    }
    const run = Animated.timing(value, {
      toValue: target,
      delay,
      duration,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: native,
    });
    run.start();
    return () => run.stop();
  }, [value, target, delay, duration, native]);
  return value;
}
