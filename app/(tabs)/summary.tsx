import React, { useState, useCallback, useRef, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Animated,
  RefreshControl,
  LayoutAnimation,
  Platform,
  UIManager,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect } from 'expo-router';
import { Trash2 } from 'lucide-react-native';
import { COLORS } from '@/constants/Colors';
import { AnimatedPressable } from '@/components/AnimatedPressable';
import { ListSkeleton } from '@/components/SkeletonLoader';
import { getHomeData, getBudget, deleteExpense, recalculateCycle } from '@/utils/api';
import type { HomeData, ManualExpense, Budget } from '@/types';

if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

function formatMoney(amount: number): string {
  return '$' + Math.max(0, amount).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function timeAgo(dateStr: string): string {
  const now = new Date();
  const then = new Date(dateStr);
  const diff = Math.floor((now.getTime() - then.getTime()) / 1000);
  if (diff < 60) return 'just now';
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  return `${Math.floor(diff / 86400)}d ago`;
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

export default function SummaryScreen() {
  const insets = useSafeAreaInsets();
  const [data, setData] = useState<HomeData | null>(null);
  const [budget, setBudget] = useState<Budget | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const loadData = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    setError('');
    console.log('[Summary] Fetching summary data');
    try {
      const [homeData, budgetData] = await Promise.all([getHomeData(), getBudget()]);
      setData(homeData);
      setBudget(budgetData);
    } catch (err) {
      console.error('[Summary] Failed to load data:', err);
      setError('Couldn\'t load your info. Pull down to try again.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(useCallback(() => { loadData(); }, [loadData]));

  const handleDeleteExpense = async (expense: ManualExpense) => {
    if (!data?.current_cycle) return;
    console.log('[Summary] Tapped: Delete expense:', expense.id);
    try {
      await deleteExpense(expense.id);
      await recalculateCycle(data.current_cycle.id);
      LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
      setData((prev) => prev ? {
        ...prev,
        expenses: prev.expenses.filter((e) => e.id !== expense.id),
      } : prev);
      console.log('[Summary] Expense deleted and cycle recalculated');
    } catch (err) {
      console.error('[Summary] Failed to delete expense:', err);
    }
  };

  if (loading) {
    return (
      <View style={[styles.container, { paddingTop: insets.top + 20 }]}>
        <Text style={styles.heading}>This cycle</Text>
        <ListSkeleton count={4} />
      </View>
    );
  }

  if (error || !data) {
    return (
      <View style={[styles.container, { paddingTop: insets.top + 20 }]}>
        <Text style={styles.heading}>This cycle</Text>
        <View style={styles.errorCard}>
          <Text style={styles.errorCardText}>{error || 'Couldn\'t load your info. Pull down to try again.'}</Text>
          <AnimatedPressable style={styles.retryBtn} onPress={() => loadData()}>
            <Text style={styles.retryBtnText}>Try again</Text>
          </AnimatedPressable>
        </View>
      </View>
    );
  }

  const cycle = data.current_cycle;
  const expenses = data.expenses || [];

  const startDate = cycle
    ? new Date(cycle.start_date + 'T00:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
    : '—';
  const endDate = cycle
    ? new Date(cycle.end_date + 'T00:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
    : '—';

  const totalBills = (data.bills || []).reduce((sum, b) => sum + Number(b.amount), 0);
  const totalSpent = expenses.reduce((sum, e) => sum + Number(e.amount), 0);
  const incomeAmount = cycle ? Number(cycle.income_amount) : 0;
  const safeRemaining = cycle ? Math.max(0, Math.floor(Number(cycle.safe_to_spend_current))) : 0;

  const incomeFormatted = formatMoney(incomeAmount);
  const totalBillsFormatted = formatMoney(totalBills);
  const totalSpentFormatted = formatMoney(totalSpent);
  const safeRemainingFormatted = formatMoney(safeRemaining);

  const foodDisplay = budget ? formatMoney(Number(budget.food_budget)) : '—';
  const gasDisplay = budget ? formatMoney(Number(budget.gas_budget)) : '—';
  const bufferDisplay = budget ? formatMoney(Number(budget.spending_buffer)) : '—';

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
      <Text style={styles.heading}>This cycle</Text>
      <Text style={styles.dateRange}>{startDate} – {endDate}</Text>

      {/* Summary card */}
      <View style={styles.summaryCard}>
        <View style={styles.summaryRow}>
          <Text style={styles.summaryLabel}>Income</Text>
          <Text style={styles.summaryValue}>{incomeFormatted}</Text>
        </View>
        <View style={styles.divider} />
        <View style={styles.summaryRow}>
          <Text style={styles.summaryLabel}>Total bills</Text>
          <Text style={styles.summaryValue}>{totalBillsFormatted}</Text>
        </View>
        <View style={styles.divider} />
        <View style={styles.summaryRow}>
          <Text style={styles.summaryLabel}>Total spent</Text>
          <Text style={styles.summaryValue}>{totalSpentFormatted}</Text>
        </View>
        <View style={styles.divider} />
        <View style={styles.summaryRow}>
          <Text style={[styles.summaryLabel, { fontWeight: '700', color: COLORS.text }]}>Safe to spend left</Text>
          <Text style={[styles.summaryValue, { color: COLORS.primary, fontWeight: '700' }]}>{safeRemainingFormatted}</Text>
        </View>
      </View>

      {/* Expenses */}
      <Text style={styles.sectionTitle}>Purchases this cycle</Text>

      {expenses.length === 0 ? (
        <View style={styles.emptyState}>
          <Text style={styles.emptyIcon}>✨</Text>
          <Text style={styles.emptyTitle}>No spending logged yet this cycle</Text>
          <Text style={styles.emptySubtitle}>Tap + on the Home screen when you spend something</Text>
        </View>
      ) : (
        <View style={styles.expenseList}>
          {expenses.map((expense, i) => {
            const expenseFormatted = formatMoney(Number(expense.amount));
            const timeDisplay = timeAgo(expense.created_at);
            return (
              <AnimatedListItem key={expense.id} index={i}>
                <View style={styles.expenseCard}>
                  <View style={styles.expenseInfo}>
                    <Text style={styles.expenseAmount}>{expenseFormatted}</Text>
                    {expense.note ? (
                      <Text style={styles.expenseNote}>{expense.note}</Text>
                    ) : null}
                    <Text style={styles.expenseTime}>{timeDisplay}</Text>
                  </View>
                  <AnimatedPressable
                    onPress={() => handleDeleteExpense(expense)}
                    style={styles.deleteBtn}
                    accessibilityLabel="Delete expense"
                  >
                    <Trash2 size={18} color={COLORS.textTertiary} />
                  </AnimatedPressable>
                </View>
              </AnimatedListItem>
            );
          })}
        </View>
      )}

      {/* Budget breakdown */}
      <Text style={styles.sectionTitle}>Budget breakdown</Text>
      <View style={styles.budgetCard}>
        <View style={styles.budgetRow}>
          <Text style={styles.budgetLabel}>Food and groceries</Text>
          <Text style={styles.budgetValue}>{foodDisplay}</Text>
        </View>
        <View style={styles.divider} />
        <View style={styles.budgetRow}>
          <Text style={styles.budgetLabel}>Gas and travel</Text>
          <Text style={styles.budgetValue}>{gasDisplay}</Text>
        </View>
        <View style={styles.divider} />
        <View style={styles.budgetRow}>
          <Text style={styles.budgetLabel}>Spending buffer</Text>
          <Text style={styles.budgetValue}>{bufferDisplay}</Text>
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
    paddingHorizontal: 24,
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
  scroll: {
    paddingHorizontal: 24,
  },
  heading: {
    fontSize: 26,
    fontWeight: '700',
    color: COLORS.text,
    letterSpacing: -0.5,
    marginBottom: 4,
  },
  dateRange: {
    fontSize: 14,
    color: COLORS.textSecondary,
    marginBottom: 20,
  },
  summaryCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: 20,
    marginBottom: 28,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
  },
  summaryLabel: {
    fontSize: 15,
    color: COLORS.textSecondary,
  },
  summaryValue: {
    fontSize: 15,
    fontWeight: '600',
    color: COLORS.text,
  },
  divider: {
    height: 1,
    backgroundColor: COLORS.divider,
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
    marginBottom: 28,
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
    marginBottom: 4,
    textAlign: 'center',
  },
  emptySubtitle: {
    fontSize: 14,
    color: COLORS.textSecondary,
    textAlign: 'center',
    lineHeight: 20,
  },
  expenseList: {
    gap: 8,
    marginBottom: 28,
  },
  expenseCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  expenseInfo: {
    flex: 1,
  },
  expenseAmount: {
    fontSize: 18,
    fontWeight: '700',
    color: COLORS.text,
    marginBottom: 2,
  },
  expenseNote: {
    fontSize: 14,
    color: COLORS.textSecondary,
    marginBottom: 2,
  },
  expenseTime: {
    fontSize: 12,
    color: COLORS.textTertiary,
  },
  deleteBtn: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  budgetCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: 20,
    marginBottom: 28,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  budgetRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 10,
  },
  budgetLabel: {
    fontSize: 15,
    color: COLORS.textSecondary,
  },
  budgetValue: {
    fontSize: 15,
    fontWeight: '600',
    color: COLORS.text,
  },
});
