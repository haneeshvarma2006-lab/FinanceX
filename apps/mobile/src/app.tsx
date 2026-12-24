import { useCallback, useEffect, useState } from 'react';
import { DarkTheme, DefaultTheme, NavigationContainer } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { Geist_400Regular } from '@expo-google-fonts/geist/400Regular';
import { Geist_500Medium } from '@expo-google-fonts/geist/500Medium';
import { Geist_600SemiBold } from '@expo-google-fonts/geist/600SemiBold';
import { Geist_700Bold } from '@expo-google-fonts/geist/700Bold';
import { useFonts } from 'expo-font';
import * as SecureStore from 'expo-secure-store';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import CalendarCheck from 'lucide-react-native/icons/calendar-check';
import ChartCandlestick from 'lucide-react-native/icons/chart-candlestick';
import CircleEllipsis from 'lucide-react-native/icons/circle-ellipsis';
import Sun from 'lucide-react-native/icons/sun';
import Wallet from 'lucide-react-native/icons/wallet';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { alerts } from './alerts';
import { api, useSession, type Session } from './api';
import type { Screens } from './nav';
import { AuthScreen } from './screens/auth';
import { AutoTrackingScreen } from './screens/auto-tracking';
import {
  AddAccountScreen,
  AddPaymentScreen,
  FinanceScreen,
  PaymentScreen,
} from './screens/finance';
import { DeleteAccountScreen, MoreScreen } from './screens/more';
import { TasksScreen } from './screens/tasks';
import { TodayScreen } from './screens/today';
import {
  AddTradeScreen,
  AddTradingAccountScreen,
  TradeScreen,
  TradingScreen,
} from './screens/trading';
import { SessionContext } from './session';
import { font, useColors } from './theme';

void SplashScreen.preventAutoHideAsync();

const Stack = createNativeStackNavigator<Screens>();
const Tab = createBottomTabNavigator();
const KEY = 'session';

const TABS = [
  ['Today', TodayScreen, Sun],
  ['Tasks', TasksScreen, CalendarCheck],
  ['Finance', FinanceScreen, Wallet],
  ['Trading', TradingScreen, ChartCandlestick],
  ['More', MoreScreen, CircleEllipsis],
] as const;

function Tabs() {
  const colors = useColors();
  return (
    <Tab.Navigator
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.accentBrand,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarLabelStyle: { fontFamily: font.medium, fontSize: 12 },
        tabBarStyle: {
          backgroundColor: colors.surfaceRaised,
          borderTopColor: colors.borderSubtle,
          elevation: 0,
        },
      }}
    >
      {TABS.map(([name, component, Icon]) => (
        <Tab.Screen
          key={name}
          name={name}
          component={component}
          options={{
            tabBarIcon: ({ color, size }) => <Icon color={color} size={size} strokeWidth={2} />,
          }}
        />
      ))}
    </Tab.Navigator>
  );
}

/** Whoever was signed in on this phone. A store that cannot be read counts as nobody. */
async function savedSession(): Promise<Session | null> {
  try {
    return JSON.parse((await SecureStore.getItemAsync(KEY)) ?? 'null');
  } catch {
    return null;
  }
}

export default function App() {
  const colors = useColors();
  const dark = colors.surfaceRaised !== 'rgba(255, 255, 255, 1)';
  const [session, setSession] = useState<Session | null>();
  const [fonts, fontError] = useFonts({
    [font.regular]: Geist_400Regular,
    [font.medium]: Geist_500Medium,
    [font.semibold]: Geist_600SemiBold,
    [font.bold]: Geist_700Bold,
  });
  const ready = session !== undefined && (fonts || fontError !== null);

  useEffect(() => void savedSession().then(setSession), []);
  useEffect(() => {
    if (ready) SplashScreen.hide();
  }, [ready]);

  const signIn = useCallback(async (next: Session) => {
    await SecureStore.setItemAsync(KEY, JSON.stringify(next));
    setSession(next);
  }, []);
  const forget = useCallback(() => {
    // This phone stops saving payments to an account nobody here is signed in to.
    alerts?.stop();
    void SecureStore.deleteItemAsync(KEY);
    setSession(null);
  }, []);
  const signOut = useCallback(async () => {
    await api('DELETE', 'auth/session').catch(() => {});
    forget();
  }, [forget]);
  useSession(session ?? null, forget);

  if (!ready) return null;

  const base = dark ? DarkTheme : DefaultTheme;
  return (
    <SafeAreaProvider>
      <StatusBar style={dark ? 'light' : 'dark'} />
      <SessionContext value={{ user: session?.user ?? null, signIn, signOut, forget }}>
        {session ? (
          <NavigationContainer
            theme={{
              ...base,
              colors: {
                ...base.colors,
                primary: colors.accentBrand,
                background: colors.surfaceSunken,
                card: colors.surfaceRaised,
                text: colors.textPrimary,
                border: colors.borderSubtle,
              },
            }}
          >
            <Stack.Navigator
              screenOptions={{
                headerTitleStyle: { fontFamily: font.semibold, fontSize: 18 },
                headerShadowVisible: false,
                headerStyle: { backgroundColor: colors.surfaceSunken },
                headerBackButtonDisplayMode: 'minimal',
              }}
            >
              <Stack.Screen name="Tabs" component={Tabs} options={{ headerShown: false }} />
              <Stack.Screen
                name="AddPayment"
                component={AddPaymentScreen}
                options={{ title: 'Add a payment' }}
              />
              <Stack.Screen
                name="Payment"
                component={PaymentScreen}
                options={{ title: 'Payment' }}
              />
              <Stack.Screen
                name="AddAccount"
                component={AddAccountScreen}
                options={{ title: 'Add an account' }}
              />
              <Stack.Screen
                name="AutoTracking"
                component={AutoTrackingScreen}
                options={{ title: 'Auto tracking' }}
              />
              <Stack.Screen
                name="AddTradingAccount"
                component={AddTradingAccountScreen}
                options={{ title: 'Add a trading account' }}
              />
              <Stack.Screen
                name="AddTrade"
                component={AddTradeScreen}
                options={{ title: 'Add a trade' }}
              />
              <Stack.Screen name="Trade" component={TradeScreen} options={{ title: 'Trade' }} />
              <Stack.Screen
                name="DeleteAccount"
                component={DeleteAccountScreen}
                options={{ title: 'Delete account' }}
              />
            </Stack.Navigator>
          </NavigationContainer>
        ) : (
          <AuthScreen />
        )}
      </SessionContext>
    </SafeAreaProvider>
  );
}
