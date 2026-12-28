import { useEffect, useState } from 'react';
import { Animated, Easing, useWindowDimensions, View } from 'react-native';
import { feel, isCalm } from './motion';
import { useColors } from './theme';

let start = () => {};
/** Paper falls over the app once: the last task of the day, a goal reached, a friend who paid. */
export const celebrate = () => {
  feel.done();
  if (!isCalm()) start();
};

const PAPERS = 40;

/** Sits over every page (app.tsx) and is empty until `celebrate`. */
export function Party() {
  const colors = useColors();
  const { width, height } = useWindowDimensions();
  const [round, setRound] = useState(0);
  const [fall] = useState(() => new Animated.Value(0));

  useEffect(() => {
    start = () => setRound((n) => n + 1);
    return () => void (start = () => {});
  }, []);
  useEffect(() => {
    if (round === 0) return;
    fall.setValue(0);
    const run = Animated.timing(fall, {
      toValue: 1,
      duration: 2400,
      easing: Easing.in(Easing.quad),
      useNativeDriver: true,
    });
    run.start(({ finished }) => finished && setRound(0));
    return () => run.stop();
  }, [round, fall]);

  if (round === 0) return null;
  const tones = [colors.accentBrand, colors.positive, colors.sun, colors.warning];
  // The same scatter each time: it falls too fast for anyone to know.
  const some = (i: number, step: number) => ((i * step) % 101) / 101;
  return (
    <View
      pointerEvents="none"
      aria-hidden
      style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, overflow: 'hidden' }}
    >
      {Array.from({ length: PAPERS }, (_, i) => (
        <Animated.View
          key={i}
          style={{
            position: 'absolute',
            left: some(i, 37) * width,
            top: -some(i, 61) * height * 0.5 - 20,
            width: 8,
            height: 13,
            borderRadius: 2,
            backgroundColor: tones[i % tones.length],
            transform: [
              {
                translateY: fall.interpolate({
                  inputRange: [0, 1],
                  outputRange: [0, height * 1.55],
                }),
              },
              {
                translateX: fall.interpolate({
                  inputRange: [0, 1],
                  outputRange: [0, (some(i, 83) - 0.5) * 160],
                }),
              },
              {
                rotate: fall.interpolate({
                  inputRange: [0, 1],
                  outputRange: ['0deg', `${(some(i, 29) - 0.5) * 1400}deg`],
                }),
              },
            ],
          }}
        />
      ))}
    </View>
  );
}
