import { useCallback, useState } from 'react';
import { Animated, Easing, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import Svg, { Circle, Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { lightAt } from '@nestedflow/domain/productivity';
import type { Weather } from './api';
import { isCalm } from './motion';
import { useColors } from './theme';

const STARS = [
  [196, 30],
  [226, 118],
  [262, 58],
  [208, 176],
  [342, 150],
  [372, 70],
] as const;
const CLOUDS = [
  { x: 232, y: 86, size: 96, ink: 0.34 },
  { x: 288, y: 128, size: 78, ink: 0.5 },
  { x: 318, y: 62, size: 66, ink: 0.3 },
] as const;
const FILL = { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 } as const;

/**
 * The sky behind Today: the hour decides the light, the weather what is in it. It moves for a few
 * seconds each time the page opens, then rests, so it costs no battery while it is looked at.
 */
export function Sky({ weather }: { weather?: Weather | null }) {
  const colors = useColors();
  const [clock] = useState(() => new Animated.Value(1));
  const now = new Date();
  const hour = now.getHours() + now.getMinutes() / 60;
  const night = lightAt(Math.floor(hour)) === 'night';
  const kind = weather?.sky ?? 'clear';
  const wet = kind === 'rain' || kind === 'storm' || kind === 'snow';
  const clouds = kind === 'clear' ? 0 : kind === 'cloudy' ? 2 : 3;

  useFocusEffect(
    useCallback(() => {
      if (isCalm()) return;
      clock.setValue(0);
      const run = Animated.timing(clock, {
        toValue: 1,
        duration: 6000,
        easing: Easing.linear,
        useNativeDriver: true,
      });
      run.start();
      return () => run.stop();
    }, [clock]),
  );

  // Up at noon, low at either end of the day.
  const y = night ? 92 : 70 + Math.abs(12.5 - hour) * 13;
  const ink = night ? colors.slabInk : colors.sun;
  const faint = wet || kind === 'fog' ? 0.3 : 1;
  const rise = clock.interpolate({ inputRange: [0, 0.18, 1], outputRange: [26, 0, 0] });
  const drops = clock.interpolate({
    // Eight falls, one after another.
    inputRange: Array.from({ length: 17 }, (_, i) => i / 16),
    outputRange: Array.from({ length: 17 }, (_, i) => (i === 16 ? 0 : i % 2 ? 16 : -18)),
  });

  return (
    <View pointerEvents="none" aria-hidden style={{ ...FILL, overflow: 'hidden' }}>
      {night && <View style={{ ...FILL, backgroundColor: 'rgba(4, 10, 44, 0.55)' }} />}
      {night && !wet && (
        <Animated.View
          style={{
            ...FILL,
            opacity: clock.interpolate({
              inputRange: [0, 0.15, 0.35, 0.55, 0.75, 1],
              outputRange: [0, 1, 0.55, 1, 0.65, 1],
            }),
          }}
        >
          <Svg
            width="100%"
            height="100%"
            viewBox="0 0 400 260"
            preserveAspectRatio="xMaxYMin slice"
          >
            {STARS.map(([cx, cy], i) => (
              <Circle
                key={cx}
                cx={cx}
                cy={cy}
                r={i % 3 === 0 ? 1.9 : 1.2}
                fill={colors.slabInk}
                opacity={0.8}
              />
            ))}
          </Svg>
        </Animated.View>
      )}
      <Animated.View
        style={{
          position: 'absolute',
          top: y - 62,
          right: 4,
          opacity: faint,
          transform: [{ translateY: rise }],
        }}
      >
        <Svg width={124} height={124} viewBox="0 0 124 124">
          <Circle cx={62} cy={62} r={62} fill={ink} opacity={0.08} />
          <Circle cx={62} cy={62} r={43} fill={ink} opacity={0.13} />
          {night ? (
            <Path d="M70 39a25 25 0 1 0 15 36 21 21 0 0 1-15-36z" fill={ink} />
          ) : (
            <Circle cx={62} cy={62} r={25} fill={ink} />
          )}
        </Svg>
      </Animated.View>
      {CLOUDS.slice(0, clouds).map(({ x, y: top, size, ink: opacity }, i) => (
        <Animated.View
          key={x}
          style={{
            position: 'absolute',
            top,
            right: 400 - x - size,
            opacity,
            transform: [
              {
                translateX: clock.interpolate({
                  inputRange: [0, 0.6, 1],
                  outputRange: [-34 - i * 16, -4, 0],
                }),
              },
            ],
          }}
        >
          <Svg width={size} height={size * 0.58} viewBox="8 -12 60 54">
            <Path
              d="M22 40a14 14 0 0 1 2-28 20 20 0 0 1 38-3 15 15 0 0 1 6 31z"
              fill={colors.slabInk}
            />
          </Svg>
        </Animated.View>
      ))}
      {wet && (
        <Animated.View
          style={{
            position: 'absolute',
            top: 178,
            right: 24,
            opacity: 0.6,
            transform: [{ translateY: drops }],
          }}
        >
          <Svg width={130} height={70} viewBox="0 0 130 70">
            {Array.from({ length: 9 }, (_, i) => (
              <Path
                key={i}
                d={`M${8 + i * 14} ${6 + ((i * 5) % 4) * 14}l${kind === 'snow' ? '0 0.1' : '-4 12'}`}
                stroke={colors.slabInk}
                strokeWidth={kind === 'snow' ? 5 : 2}
                strokeLinecap="round"
              />
            ))}
          </Svg>
        </Animated.View>
      )}
      {/* Keeps the words readable whatever is behind them. */}
      <Svg width="100%" height="100%" style={{ position: 'absolute' }} preserveAspectRatio="none">
        <Defs>
          <LinearGradient id="shade" x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0.35" stopColor={colors.slab} stopOpacity={night ? 0 : 0.85} />
            <Stop offset="0.85" stopColor={colors.slab} stopOpacity={0} />
          </LinearGradient>
        </Defs>
        <Rect width="100%" height="100%" fill="url(#shade)" />
      </Svg>
    </View>
  );
}
