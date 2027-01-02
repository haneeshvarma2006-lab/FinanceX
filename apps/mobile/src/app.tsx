import { useCallback, useEffect, useState } from 'react';
import {
  DarkTheme,
  DefaultTheme,
  NavigationContainer,
  type LinkingOptions,
} from '@react-navigation/native';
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
import { Linking, Platform } from 'react-native';
import CalendarCheck from 'lucide-react-native/icons/calendar-check';
import ChartCandlestick from 'lucide-react-native/icons/chart-candlestick';
import CircleEllipsis from 'lucide-react-native/icons/circle-ellipsis';
import Sun from 'lucide-react-native/icons/sun';
import Wallet from 'lucide-react-native/icons/wallet';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { alerts } from './alerts';
import { api, useSession, type Session } from './api';
import type { Screens } from './nav';
import { widget } from './left-today';
import { Party } from './party';
import { AuthScreen } from './screens/auth';
import { AutoTrackingScreen } from './screens/auto-tracking';
import { CanBuyScreen } from './screens/can-buy';
import { CityScreen } from './screens/city';
import {
  AddAccountScreen,
  AddPaymentScreen,
  FinanceScreen,
  PaymentScreen,
} from './screens/finance';
import { FriendsScreen, SplitScreen } from './screens/friends';
import { AddGoalScreen, GoalScreen, GoalsScreen } from './screens/goals';
import { ImportScreen } from './screens/import';
import { DeleteAccountScreen, MoreScreen } from './screens/more';
import { NoteScreen, NotesScreen } from './screens/notes';
import { PaymentsScreen } from './screens/payments';
import {
  AddBillScreen,
  BillScreen,
  BillsScreen,
  BudgetScreen,
  BudgetsScreen,
} from './screens/plans';
import { SetRightScreen } from './screens/set-right';
import { SortScreen } from './screens/sort';
import { StoryScreen } from './screens/story';
import { AddTaskScreen, TasksScreen } from './screens/tasks';
import { AddHabitScreen, TodayScreen } from './screens/today';
import {
  AddTradeScreen,
  AddTradingAccountScreen,
  TradeScreen,
  TradingScreen,
} from './screens/trading';
import { lock, LockCover } from './lock';
import { SessionContext } from './session';
import { TabBar } from './tab-bar';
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

const ICONS = TABS.map(([, , icon]) => icon);

const Tabs = () => (
  <Tab.Navigator
    screenOptions={{ headerShown: false, animation: 'fade' }}
    tabBar={(props) => <TabBar {...props} icons={ICONS} />}
  >
    {TABS.map(([name, component]) => (
      <Tab.Screen key={name} name={name} component={component} />
    ))}
  </Tab.Navigator>
);

/**
 * The link that opened the app, handed over once. Android keeps answering with
 * it, which would show one person's bank message to the next one to sign in.
 */
let taken = false;
const openedWith = () => {
  if (taken) return null;
  taken = true;
  return Linking.getInitialURL();
};

/** A bank's message shared to the app comes as nestedflow://message?text=… (modules/reader). */
const LINKS: LinkingOptions<Screens> = {
  prefixes: ['nestedflow://'],
  getInitialURL: openedWith,
  config: { initialRouteName: 'Tabs', screens: { AddPayment: 'message' } },
};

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
    widget?.clear();
    lock.clear();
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
          <>
            <NavigationContainer
              linking={LINKS}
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
                  headerTintColor: colors.textPrimary,
                  headerTitleAlign: 'center',
                }}
              >
                <Stack.Screen
                  name="Tabs"
                  component={Tabs}
                  options={{
                    headerShown: false,
                    // An iPhone asks the page, not <StatusBar>, and every tab opens on cobalt.
                    ...(Platform.OS === 'ios' && { statusBarStyle: 'light' }),
                  }}
                />
                <Stack.Screen
                  name="AddTask"
                  component={AddTaskScreen}
                  options={{ title: 'Add a task', animation: 'slide_from_bottom' }}
                />
                <Stack.Screen name="Goals" component={GoalsScreen} options={{ title: 'Goals' }} />
                <Stack.Screen name="Goal" component={GoalScreen} options={{ title: 'Goal' }} />
                <Stack.Screen
                  name="AddGoal"
                  component={AddGoalScreen}
                  options={{ title: 'Set a goal', animation: 'slide_from_bottom' }}
                />
                <Stack.Screen
                  name="CanBuy"
                  component={CanBuyScreen}
                  options={{ title: 'Can I buy it?', animation: 'slide_from_bottom' }}
                />
                <Stack.Screen
                  name="SetRight"
                  component={SetRightScreen}
                  options={{ title: 'Fix my numbers', animation: 'slide_from_bottom' }}
                />
                <Stack.Screen
                  name="Friends"
                  component={FriendsScreen}
                  options={{ title: 'Friends' }}
                />
                <Stack.Screen
                  name="Split"
                  component={SplitScreen}
                  options={{ title: 'Split a bill', animation: 'slide_from_bottom' }}
                />
                <Stack.Screen
                  name="Story"
                  component={StoryScreen}
                  options={{
                    headerShown: false,
                    animation: 'fade_from_bottom',
                    ...(Platform.OS === 'ios' && { statusBarStyle: 'light' }),
                  }}
                />
                <Stack.Screen
                  name="City"
                  component={CityScreen}
                  options={{ title: 'Weather', animation: 'slide_from_bottom' }}
                />
                <Stack.Screen
                  name="AddHabit"
                  component={AddHabitScreen}
                  options={{ title: 'Start a habit', animation: 'slide_from_bottom' }}
                />
                <Stack.Screen
                  name="Budgets"
                  component={BudgetsScreen}
                  options={{ title: 'Budgets' }}
                />
                <Stack.Screen
                  name="Budget"
                  component={BudgetScreen}
                  options={{ title: 'Monthly limit', animation: 'slide_from_bottom' }}
                />
                <Stack.Screen name="Bills" component={BillsScreen} options={{ title: 'Bills' }} />
                <Stack.Screen
                  name="AddBill"
                  component={AddBillScreen}
                  options={({ route }) => ({
                    title: route.params?.bill ? 'Change this bill' : 'Add a bill',
                    animation: 'slide_from_bottom',
                  })}
                />
                <Stack.Screen name="Bill" component={BillScreen} options={{ title: 'Bill' }} />
                <Stack.Screen name="Notes" component={NotesScreen} options={{ title: 'Notes' }} />
                <Stack.Screen name="Note" component={NoteScreen} options={{ title: 'Note' }} />
                <Stack.Screen
                  name="AddPayment"
                  component={AddPaymentScreen}
                  options={({ route }) => ({
                    title: route.params?.payment ? 'Change this payment' : 'Add a payment',
                    animation: 'slide_from_bottom',
                  })}
                />
                <Stack.Screen
                  name="Import"
                  component={ImportScreen}
                  options={{ title: 'Import a statement' }}
                />
                <Stack.Screen
                  name="Payment"
                  component={PaymentScreen}
                  options={{ title: 'Payment' }}
                />
                <Stack.Screen
                  name="Payments"
                  component={PaymentsScreen}
                  options={({ route }) => ({ title: route.params?.title ?? 'Payments' })}
                />
                <Stack.Screen
                  name="Sort"
                  component={SortScreen}
                  options={{ title: 'Sort payments' }}
                />
                <Stack.Screen
                  name="AddAccount"
                  component={AddAccountScreen}
                  options={{ title: 'Add an account', animation: 'slide_from_bottom' }}
                />
                <Stack.Screen
                  name="AutoTracking"
                  component={AutoTrackingScreen}
                  options={{ title: 'Auto tracking' }}
                />
                <Stack.Screen
                  name="AddTradingAccount"
                  component={AddTradingAccountScreen}
                  options={{ title: 'Add a trading account', animation: 'slide_from_bottom' }}
                />
                <Stack.Screen
                  name="AddTrade"
                  component={AddTradeScreen}
                  options={{ title: 'Add a trade', animation: 'slide_from_bottom' }}
                />
                <Stack.Screen name="Trade" component={TradeScreen} options={{ title: 'Trade' }} />
                <Stack.Screen
                  name="DeleteAccount"
                  component={DeleteAccountScreen}
                  options={{ title: 'Delete account' }}
                />
              </Stack.Navigator>
            </NavigationContainer>
            <LockCover signOut={() => void signOut()} />
          </>
        ) : (
          <AuthScreen />
        )}
        <Party />
      </SessionContext>
    </SafeAreaProvider>
  );
}
