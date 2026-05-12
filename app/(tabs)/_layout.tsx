import React from 'react';
import { Stack, usePathname } from 'expo-router';
import { View, useWindowDimensions } from 'react-native';
import FloatingTabBar, { TabBarItem } from '@/components/FloatingTabBar';
import { useAuth } from '@/contexts/AuthContext';
import { getProfile } from '@/utils/api';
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
  label: 'Savings',
};

export default function TabLayout() {
  useSubscriptionGuard();

  const { width } = useWindowDimensions();
  const { user } = useAuth();
  const [isPlus, setIsPlus] = React.useState(false);

  React.useEffect(() => {
    if (user) {
      getProfile()
        .then((profile) => setIsPlus(profile.is_plus))
        .catch(() => {});
    }
  }, [user]);

  const tabs = isPlus ? [...BASE_TABS, SAVINGS_TAB] : BASE_TABS;
  const containerWidth = width - 48;

  return (
    <View style={{ flex: 1 }}>
      <Stack screenOptions={{ headerShown: false, animation: 'none' }}>
        <Stack.Screen name="index" />
        <Stack.Screen name="summary" />
        <Stack.Screen name="bills" />
        <Stack.Screen name="settings" />
        <Stack.Screen name="savings" />
      </Stack>
      <FloatingTabBar tabs={tabs} containerWidth={containerWidth} />
    </View>
  );
}
