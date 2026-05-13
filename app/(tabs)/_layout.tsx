import React from 'react';
import { Stack, useRouter } from 'expo-router';
import { View, useWindowDimensions } from 'react-native';
import FloatingTabBar, { TabBarItem } from '@/components/FloatingTabBar';
import { useSubscription } from '@/contexts/SubscriptionContext';
import { useSubscriptionGuard } from "@/hooks/useSubscriptionGuard";

const BASE_TABS: TabBarItem[] = [
  { name: 'index', route: '/(tabs)', icon: 'home', label: 'Home' },
  { name: 'summary', route: '/(tabs)/summary', icon: 'list', label: 'Summary' },
  { name: 'bills', route: '/(tabs)/bills', icon: 'event', label: 'Bills' },
  { name: 'settings', route: '/(tabs)/settings', icon: 'settings', label: 'Settings' },
];

const SAVINGS_TAB: TabBarItem = {
  name: 'savings',
  route: '/(tabs)/savings',
  icon: 'savings',
  label: 'Savings ✨',
};

export default function TabLayout() {
  useSubscriptionGuard();

  const { width } = useWindowDimensions();
  const { isPlus } = useSubscription();
  const router = useRouter();

  // Always show Savings tab — free users are intercepted on press
  const tabs = [...BASE_TABS, SAVINGS_TAB];
  const containerWidth = width - 48;

  // Intercept Savings tab press for free users
  const handleSavingsTabPress = () => {
    if (!isPlus) {
      router.push('/paywall');
      return;
    }
    router.push('/(tabs)/savings');
  };

  return (
    <View style={{ flex: 1 }}>
      <Stack screenOptions={{ headerShown: false, animation: 'none' }}>
        <Stack.Screen name="index" />
        <Stack.Screen name="summary" />
        <Stack.Screen name="bills" />
        <Stack.Screen name="settings" />
        <Stack.Screen name="savings" />
      </Stack>
      <FloatingTabBar
        tabs={tabs}
        containerWidth={containerWidth}
        onTabPress={(tab) => {
          if (tab.name === 'savings' && !isPlus) {
            router.push('/paywall');
            return true; // handled
          }
          return false; // let default navigation happen
        }}
      />
    </View>
  );
}
