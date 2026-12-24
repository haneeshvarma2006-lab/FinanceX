import { useEffect, useState } from 'react';
import { Animated, Pressable, View } from 'react-native';
import type { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { Icon } from './art';
import { feel, isCalm } from './motion';
import { useColors } from './theme';
import { Text } from './ui';

/** A bar that floats over the page, with a cobalt pill that slides to the open tab. */
export function TabBar({ state, navigation, icons }: BottomTabBarProps & { icons: Icon[] }) {
  const colors = useColors();
  const { bottom } = useSafeAreaInsets();
  const [width, setWidth] = useState(0);
  const [at] = useState(() => new Animated.Value(state.index));
  useEffect(() => {
    if (isCalm()) at.setValue(state.index);
    else
      Animated.spring(at, {
        toValue: state.index,
        speed: 18,
        bounciness: 5,
        useNativeDriver: true,
      }).start();
  }, [at, state.index]);
  const each = width / state.routes.length;

  return (
    <View
      style={{
        position: 'absolute',
        left: 16,
        right: 16,
        bottom: Math.max(bottom, 12) + 4,
        borderRadius: 32,
        borderWidth: 1,
        borderColor: colors.borderSubtle,
        backgroundColor: colors.surfaceRaised,
        boxShadow: '0px 2px 6px rgba(20, 28, 60, 0.08), 0px 14px 36px rgba(20, 28, 60, 0.18)',
      }}
    >
      <View
        accessibilityRole="tablist"
        onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
        style={{ flexDirection: 'row', height: 68, marginHorizontal: 6 }}
      >
        {width > 0 && (
          <Animated.View
            style={{
              position: 'absolute',
              top: 9,
              left: (each - 52) / 2,
              width: 52,
              height: 32,
              borderRadius: 16,
              backgroundColor: colors.accentBrand,
              transform: [{ translateX: Animated.multiply(at, each) }],
            }}
          />
        )}
        {state.routes.map((route, i) => {
          const on = i === state.index;
          const Picture = icons[i]!;
          return (
            <Pressable
              key={route.key}
              accessibilityRole="tab"
              accessibilityLabel={route.name}
              accessibilityState={{ selected: on }}
              onPress={() => {
                const event = navigation.emit({
                  type: 'tabPress',
                  target: route.key,
                  canPreventDefault: true,
                });
                if (on || event.defaultPrevented) return;
                feel.tick();
                navigation.navigate(route.name);
              }}
              style={{ flex: 1, alignItems: 'center', paddingTop: 9, gap: 3 }}
            >
              <View style={{ height: 32, justifyContent: 'center' }}>
                <Picture
                  size={21}
                  color={on ? colors.accentContrast : colors.textMuted}
                  strokeWidth={2.1}
                />
              </View>
              <Text
                weight={on ? 'semibold' : 'medium'}
                tone={on ? 'textPrimary' : 'textMuted'}
                maxFontSizeMultiplier={1.2}
                style={{ fontSize: 11, lineHeight: 14 }}
              >
                {route.name}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
