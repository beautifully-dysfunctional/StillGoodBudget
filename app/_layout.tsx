import React, { useEffect } from 'react';
import { Stack, useRouter, useSegments } from 'expo-router';
import { ThemeProvider, DarkTheme, DefaultTheme } from '@react-navigation/native';
import { useColorScheme, Platform } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import * as Linking from 'expo-linking';
import { AuthProvider, useAuth } from '@/contexts/AuthContext';
import { WidgetProvider } from '@/contexts/WidgetContext';
import { SubscriptionProvider } from '@/contexts/SubscriptionContext';
import { supabase } from '@/lib/supabase';

function NavigationGuard({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  const router = useRouter();
  const segments = useSegments();

  useEffect(() => {
    if (loading) return;

    const inAuthGroup = segments[0] === 'auth' || segments[0] === 'auth-popup' || segments[0] === 'auth-callback';
    const inOnboarding = segments[0] === 'onboarding';

    if (!user) {
      if (!inAuthGroup) {
        console.log('[Nav] No user — redirecting to /auth');
        router.replace('/auth');
      }
      return;
    }

    // User is authenticated — check onboarding asynchronously
    if (!inAuthGroup && !inOnboarding) {
      void supabase
        .from('users')
        .select('onboarding_complete')
        .eq('id', user.id)
        .single()
        .then(({ data, error }) => {
          if (!error && data && !data.onboarding_complete) {
            console.log('[Nav] Onboarding incomplete — redirecting to /onboarding/step1');
            router.replace('/onboarding/step1');
          }
        });
    }
  }, [user, loading, segments, router]);

  return <>{children}</>;
}

/** Parse a stillgood://add-expense?amount=X&note=Y deep link and navigate to the route. */
function useAddExpenseDeepLink() {
  const router = useRouter();

  useEffect(() => {
    if (Platform.OS === 'web') return;

    function handleUrl(url: string) {
      console.log('[DeepLink] Received URL:', url);
      try {
        const parsed = Linking.parse(url);
        // Match both stillgood://add-expense and stillgood:///add-expense
        const path = parsed.path?.replace(/^\/+/, '') ?? '';
        if (path === 'add-expense') {
          const amount = parsed.queryParams?.amount as string | undefined;
          const note = parsed.queryParams?.note as string | undefined;
          console.log('[DeepLink] Navigating to /add-expense — amount:', amount, 'note:', note);
          router.push({
            pathname: '/add-expense',
            params: { amount: amount ?? '', note: note ?? '' },
          });
        }
      } catch (e) {
        console.warn('[DeepLink] Failed to parse URL:', e);
      }
    }

    // Handle URL that launched the app (cold start from Siri)
    Linking.getInitialURL().then((url) => {
      if (url) {
        console.log('[DeepLink] Initial URL on launch:', url);
        handleUrl(url);
      }
    });

    // Handle URL while app is already open (warm start from Siri)
    const subscription = Linking.addEventListener('url', ({ url }) => handleUrl(url));
    return () => subscription.remove();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}

export default function RootLayout() {
  const colorScheme = useColorScheme();
  const router = useRouter();

  useAddExpenseDeepLink();

  useEffect(() => {
    if (Platform.OS === 'web') return;

    let subscription: { remove: () => void } | null = null;

    try {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const Notifications = require('expo-notifications');

      Notifications.setNotificationHandler({
        handleNotification: async () => ({
          shouldShowAlert: true,
          shouldPlaySound: true,
          shouldSetBadge: false,
        }),
      });

      console.log('[Layout] Setting up notification response listener');
      subscription = Notifications.addNotificationResponseReceivedListener(
        (response: { notification: { request: { content: { data?: { type?: string } } } } }) => {
          const type = response.notification.request.content.data?.type;
          console.log('[Layout] Notification tapped — type:', type);
          router.replace('/(tabs)');
        }
      );
    } catch (e) {
      console.log('[Layout] Notification setup skipped:', e);
    }

    return () => {
      if (subscription) {
        subscription.remove();
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
          <AuthProvider>
            <SubscriptionProvider>
              <WidgetProvider>
                <NavigationGuard>
                  <Stack screenOptions={{ headerShown: false }}>
                    <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
                    <Stack.Screen name="onboarding" options={{ headerShown: false }} />
                    <Stack.Screen name="paywall" options={{ headerShown: false }} />
                    <Stack.Screen name="auth" options={{ headerShown: false }} />
                    <Stack.Screen name="auth-popup" options={{ headerShown: false }} />
                    <Stack.Screen name="auth-callback" options={{ headerShown: false }} />
                    <Stack.Screen
                      name="add-expense"
                      options={{
                        headerShown: false,
                        presentation: 'modal',
                        animation: 'slide_from_bottom',
                      }}
                    />
                  </Stack>
                </NavigationGuard>
              </WidgetProvider>
            </SubscriptionProvider>
          </AuthProvider>
        </ThemeProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
