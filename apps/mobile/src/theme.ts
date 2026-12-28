import { useColorScheme } from 'react-native';
import { dark, light } from '@nestedflow/tokens';
import { toRgb } from './oklch';

export type Colors = Record<keyof typeof light, string>;

const convert = (theme: typeof light | typeof dark) =>
  Object.fromEntries(Object.entries(theme).map(([k, v]) => [k, toRgb(v)])) as Colors;
const themes = { light: convert(light), dark: convert(dark) };

export const useTheme = () => (useColorScheme() === 'dark' ? 'dark' : 'light');
/** The website's own colours, following the phone's light or dark setting. */
export const useColors = (): Colors => themes[useTheme()];

export const font = {
  regular: 'Geist-Regular',
  medium: 'Geist-Medium',
  semibold: 'Geist-SemiBold',
  bold: 'Geist-Bold',
} as const;
