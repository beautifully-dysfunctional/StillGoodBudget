import React, { useState, useCallback, useRef, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Animated,
  RefreshControl,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect, useRouter } from 'expo-router';
import { COLORS } from '@/constants/Colors';
import { AnimatedPressable } from '@/components/AnimatedPressable';
import { ListSkeleton } from '@/components/SkeletonLoader';
import { listSavings, getProfile, getBudget } from '@/utils/api';
import type { SavingsHistory, UserProfile, Budget } from '@/types';

function formatMoney(amount: number): string {
  return '$' + Math.max(0, amount).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function AnimatedListItem({ index, children }: { index: number; children: React.ReactNode }) {
  const opacity = useRef(new Animated.Value(0)).current;
  const translateY = useRef(new Animated.Value(12)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(opacity, { toValue: 1, duration: 350, delay: index * 60, useNativeDriver: true }),
      Animated.timing(translateY, { toValue: 0, duration: 350, delay: index * 60, useNativeDriver: true }),
    ]).start();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <Animated.View style={{ opacity, transform: [{ translateY }] }}>
      {children}
    </Animated.View>
  );
}

export default function SavingsScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const [savings, setSavings] = useState<SavingsHistory[]>([]);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [budget, setBudget] = useState<Budget | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const loadData = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    setError('');
    console.log('[Savings] Fetching savings data');
    try {
      const [savingsData, prof, bud] = await Promise.all([
        listSavings(),
        getProfile(),
        getBudget(),
      ]);
      setSavings(savingsData);
      setProfile(prof);
      setBudget(bud);
    } catch (err) {
      console.error('[Savings] Failed to load savings:', err);
      setError('Couldn\'t load your info. Pull down to try again.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(useCallback(() => { loadData(); }, [loadData]));

  if (loading) {
    return (
      <View style={[styles.container, { paddingTop: insets.top + 20 }]}>
        <Text style={styles.heading}>Your savings</Text>
        <ListSkeleton count={3} />
      </View>
    );
  }

  // Not plus — show upgrade prompt
  if (profile && !profile.is_plus) {
    return (
      <ScrollView
        style={{ flex: 1, backgroundColor: COLORS.background }}
        contentContainerStyle={[styles.scroll, { paddingTop: insets.top + 20, paddingBottom: 120 }]}
      >
        <Text style={styles.heading}>Your savings</Text>
        <View style={styles.upgradeCard}>
          <Text style={styles.upgradeEmoji}>📊</Text>
          <Text style={styles.upgradeTitle}>Savings history is a Plus feature</Text>
          <Text style={styles.upgradeSubtext}>
            Track your savings progress across every paycheck cycle with Still Good Plus.
          </Text>
          <AnimatedPressable
            style={styles.upgradeBtn}
            onPress={() => {
              console.log('[Savings] Tapped: Upgrade to Plus');
              router.push('/paywall');
            }}
          >
            <Text style={styles.upgradeBtnText}>Upgrade to Plus — $3.99/month</Text>
          </AnimatedPressable>
        </View>
      </ScrollView>
    );
  }

  if (error) {
    return (
      <View style={[styles.container, { paddingTop: insets.top + 20 }]}>
        <Text style={styles.heading}>Your savings</Text>
        <View style={styles.errorCard}>
          <Text style={styles.errorCardText}>{error}</Text>
          <AnimatedPressable style={styles.retryBtn} onPress={() => loadData()}>
            <Text style={styles.retryBtnText}>Try again</Text>
          </AnimatedPressable>
        </View>
      </View>
    );
  }

  const totalSaved = savings.reduce((sum, s) => sum + Number(s.amount_saved), 0);
  const totalFormatted = formatMoney(totalSaved);
  const currentGoal = budget ? Number(budget.savings_goal) : 0;
  const currentGoalFormatted = formatMoney(currentGoal);

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: COLORS.background }}
      contentContainerStyle={[styles.scroll, { paddingTop: insets.top + 20, paddingBottom: 120 }]}
      showsVerticalScrollIndicator={false}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => { setRefreshing(true); loadData(true); }}
          tintColor={COLORS.primary}
        />
      }
    >
      <Text style={styles.heading}>Your savings</Text>

      {/* Total saved card */}
      <View style={styles.totalCard}>
        <Text style={styles.totalLabel}>Total saved</Text>
        <Text style={styles.totalAmount}>{totalFormatted}</Text>
        <Text style={styles.totalSub}>across all cycles</Text>
      </View>

      {/* Current goal */}
      <View style={styles.goalCard}>
        <Text style={styles.goalLabel}>Current savings goal</Text>
        <Text style={styles.goalAmount}>{currentGoalFormatted}</Text>
        <Text style={styles.goalSub}>per paycheck</Text>
      </View>

      {/* History */}
      <Text style={styles.sectionTitle}>Savings history</Text>

      {savings.length === 0 ? (
        <View style={styles.emptyState}>
          <Text style={styles.emptyIcon}>💚</Text>
          <Text style={styles.emptyTitle}>Your first cycle 💚</Text>
          <Text style={styles.emptySubtitle}>It starts here. Complete your first cycle to see savings history.</Text>
        </View>
      ) : (
        <View style={styles.historyList}>
          {savings.map((entry, i) => {
            const entryFormatted = formatMoney(Number(entry.amount_saved));
            const dateDisplay = new Date(entry.date).toLocaleDateString('en-US', {
              month: 'short',
              day: 'numeric',
              year: 'numeric',
            });
            return (
              <AnimatedListItem key={entry.id} index={i}>
                <View style={styles.historyCard}>
                  <View>
                    <Text style={styles.historyDate}>{dateDisplay}</Text>
                  </View>
                  <Text style={styles.historyAmount}>{entryFormatted}</Text>
                </View>
              </AnimatedListItem>
            );
          })}
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
    paddingHorizontal: 24,
  },
  scroll: {
    paddingHorizontal: 24,
  },
  heading: {
    fontSize: 26,
    fontWeight: '700',
    color: COLORS.text,
    letterSpacing: -0.5,
    marginBottom: 20,
  },
  errorCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: 24,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
    marginTop: 20,
  },
  errorCardText: {
    fontSize: 15,
    color: COLORS.textSecondary,
    textAlign: 'center',
    marginBottom: 16,
    lineHeight: 22,
  },
  retryBtn: {
    backgroundColor: COLORS.primary,
    borderRadius: 12,
    paddingHorizontal: 24,
    paddingVertical: 12,
  },
  retryBtnText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  totalCard: {
    backgroundColor: COLORS.primaryMuted,
    borderRadius: 20,
    padding: 24,
    alignItems: 'center',
    marginBottom: 12,
  },
  totalLabel: {
    fontSize: 13,
    color: COLORS.primary,
    fontWeight: '600',
    letterSpacing: 0.5,
    marginBottom: 8,
  },
  totalAmount: {
    fontSize: 44,
    fontWeight: '800',
    color: COLORS.primaryDark,
    letterSpacing: -1,
    marginBottom: 4,
  },
  totalSub: {
    fontSize: 14,
    color: COLORS.primaryDark,
    opacity: 0.7,
  },
  goalCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: 20,
    marginBottom: 28,
    borderWidth: 1,
    borderColor: COLORS.border,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  goalLabel: {
    fontSize: 15,
    color: COLORS.textSecondary,
    fontWeight: '500',
  },
  goalAmount: {
    fontSize: 20,
    fontWeight: '700',
    color: COLORS.text,
  },
  goalSub: {
    fontSize: 13,
    color: COLORS.textTertiary,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: COLORS.text,
    marginBottom: 12,
  },
  emptyState: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: 32,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  emptyIcon: {
    fontSize: 32,
    marginBottom: 12,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.text,
    marginBottom: 6,
    textAlign: 'center',
  },
  emptySubtitle: {
    fontSize: 14,
    color: COLORS.textSecondary,
    textAlign: 'center',
    lineHeight: 20,
  },
  historyList: {
    gap: 8,
  },
  historyCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  historyDate: {
    fontSize: 15,
    fontWeight: '500',
    color: COLORS.text,
  },
  historyAmount: {
    fontSize: 17,
    fontWeight: '700',
    color: COLORS.primary,
  },
  upgradeCard: {
    backgroundColor: COLORS.plus,
    borderRadius: 20,
    padding: 28,
    alignItems: 'center',
  },
  upgradeEmoji: {
    fontSize: 40,
    marginBottom: 16,
  },
  upgradeTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: COLORS.plusText,
    textAlign: 'center',
    marginBottom: 10,
  },
  upgradeSubtext: {
    fontSize: 15,
    color: COLORS.plusText,
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: 24,
    opacity: 0.8,
  },
  upgradeBtn: {
    backgroundColor: COLORS.plusText,
    borderRadius: 12,
    paddingVertical: 14,
    paddingHorizontal: 24,
    alignItems: 'center',
  },
  upgradeBtnText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#FFFFFF',
  },
});
