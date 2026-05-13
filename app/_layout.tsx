import React, { useEffect, useState } from 'react';
import { Stack, useRouter, useSegments, usePathname } from 'expo-router';
import { ThemeProvider, DarkTheme, DefaultTheme } from '@react-navigation/native';
import { useColorScheme, Platform } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { AuthProvider, useAuth } from '@/contexts/AuthContext';
import { WidgetProvider } from '@/contexts/WidgetContext';
import { SubscriptionProvider, useSubscription } from "@/contexts/SubscriptionContext";
import { getProfile } from '@/utils/api';
import { isOnboardingComplete } from "@/utils/onboardingStorage";

function NavigationGuard({ children }: { children: React.ReactNode }) {
  const [onboardingComplete, setOnboardingComplete] = useState<boolean | null>(null);
  const pathname = usePathname();
  const { user, loading } = useAuth();
  const router = useRouter();
  const segments = useSegments();

  useEffect(() => {
    isOnboardingComplete().then((complete) => {
      setOnboardingComplete(complete);
    });
  }, [pathname]);

  useEffect(() => {
    if (onboardingComplete === null) return;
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

    // User is authenticated — check onboarding
    if (!inAuthGroup && !inOnboarding) {
      getProfile()
        .then((profile) => {
          if (!profile.onboarding_complete) {
            console.log('[Nav] Onboarding incomplete — redirecting to /onboarding/step1');
            router.replace('/onboarding/step1');
          }
        })
        .catch((err) => {
          console.error('[Nav] Failed to fetch profile for nav guard:', err);
        });
    }
  }, [user, loading, segments, onboardingComplete, router]);

  if (onboardingComplete === null) {
    return null;
  }

  return <>{children}</>;
}

// SubscriptionRedirect removed — Plus is a soft gate.
// Free users can use the app; Plus features show the paywall inline.
// The paywall is accessible via Settings, Savings tab, and Plus badges.

function SubscriptionRedirect() {
  const { isSubscribed, loading } = useSubscription();
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (loading || authLoading) return;
    const onAuthScreen = pathname === "/auth";
    if (onAuthScreen) return;
    if (!user) {
      router.replace("/auth");
      return;
    }
    const onOnboarding = pathname.startsWith("/onboarding");
    if (onOnboarding) return;

    let cancelled = false;
    isOnboardingComplete().then((done) => {
      if (cancelled) return;
      if (!done) {
        router.replace("/onboarding");
        return;
      }
      const onPaywall = pathname === "/paywall";
      if (onPaywall) return;
      if (!isSubscribed) {
        router.replace("/paywall");
      }
    }).catch(() => {
      if (cancelled) return;
      const onPaywall = pathname === "/paywall";
      if (onPaywall) return;
      if (!isSubscribed) {
        router.replace("/paywall");
      }
    });
    return () => { cancelled = true; };
  }, [isSubscribed, loading, authLoading, pathname, user]);

  return null;
}

export default function RootLayout() {
  const colorScheme = useColorScheme();
  const router = useRouter();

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
          <SubscriptionRedirect />
            <WidgetProvider>
              <NavigationGuard>

                <Stack screenOptions={{ headerShown: false }}>
                  <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
                  <Stack.Screen name="onboarding" options={{ headerShown: false }} />
                  <Stack.Screen name="paywall" options={{ headerShown: false }} />
                  <Stack.Screen name="auth" options={{ headerShown: false }} />
                  <Stack.Screen name="auth-popup" options={{ headerShown: false }} />
                  <Stack.Screen name="auth-callback" options={{ headerShown: false }} />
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
