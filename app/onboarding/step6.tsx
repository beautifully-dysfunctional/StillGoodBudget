import React, { useEffect, useState, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Animated,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { COLORS } from '@/constants/Colors';
import { AnimatedPressable } from '@/components/AnimatedPressable';
import {
  listIncomeSources,
  getBudget,
  listBills,
  createPaycheckCycle,
  updateProfile,
} from '@/utils/api';

export default function OnboardingStep6() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const [safeToSpend, setSafeToSpend] = useState(0);
  const [savingsGoal, setSavingsGoal] = useState(0);
  const [nextPayDate, setNextPayDate] = useState('');
  const [daysAway, setDaysAway] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [navigating, setNavigating] = useState(false);

  const fadeAnim = useRef(new Animated.Value(0)).current;
  const scaleAnim = useRef(new Animated.Value(0.9)).current;

  useEffect(() => {
    setupCycle();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const setupCycle = async () => {
    console.log('[Onboarding Step6] Setting up first paycheck cycle');
    try {
      const [sources, budget, bills] = await Promise.all([
        listIncomeSources(),
        getBudget(),
        listBills(),
      ]);

      if (sources.length === 0) {
        setError('No income source found. Please go back and add one.');
        setLoading(false);
        return;
      }

      const source = sources[0];
      const incomeAmount = Number(source.amount);
      const food = Number(budget.food_budget);
      const gas = Number(budget.gas_budget);
      const buffer = Number(budget.spending_buffer);
      const savings = Number(budget.savings_goal);
      const billsTotal = bills.reduce((sum, b) => sum + Number(b.amount), 0);

      const calculated = Math.max(0, incomeAmount - food - gas - buffer - savings - billsTotal);
      const safeFloor = Math.floor(calculated);

      setSafeToSpend(safeFloor);
      setSavingsGoal(savings);

      const payDate = source.next_pay_date;
      setNextPayDate(payDate);

      const today = new Date();
      const pay = new Date(payDate);
      const diff = Math.ceil((pay.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
      setDaysAway(Math.max(0, diff));

      // Create the paycheck cycle
      const todayStr = today.toISOString().split('T')[0];
      const cycle = await createPaycheckCycle({
        start_date: todayStr,
        end_date: payDate,
        income_amount: incomeAmount,
        safe_to_spend_start: safeFloor,
        safe_to_spend_current: safeFloor,
        savings_contributed: savings,
        pocket_amount: 0,
      });
      console.log('[Onboarding Step6] Paycheck cycle created:', cycle.id);

      // Mark onboarding complete
      await updateProfile({ onboarding_complete: true });
      console.log('[Onboarding Step6] Onboarding marked complete');

      setLoading(false);

      Animated.parallel([
        Animated.timing(fadeAnim, { toValue: 1, duration: 600, useNativeDriver: true }),
        Animated.spring(scaleAnim, { toValue: 1, useNativeDriver: true, damping: 15, stiffness: 100 }),
      ]).start();
    } catch (err) {
      console.error('[Onboarding Step6] Failed to set up cycle:', err);
      setError('Something went wrong setting up your account. Try again.');
      setLoading(false);
    }
  };

  const handleGoToApp = () => {
    console.log('[Onboarding Step6] Tapped: Take me there');
    setNavigating(true);
    router.replace('/(tabs)');
  };

  const formattedDate = nextPayDate
    ? new Date(nextPayDate + 'T00:00:00').toLocaleDateString('en-US', { month: 'long', day: 'numeric' })
    : '';

  const safeToSpendDisplay = safeToSpend.toString();
  const savingsDisplay = Math.floor(savingsGoal).toString();

  if (loading) {
    return (
      <View style={[styles.loadingContainer, { paddingTop: insets.top }]}>
        <Text style={styles.loadingText}>Calculating your number...</Text>
      </View>
    );
  }

  if (error) {
    return (
      <View style={[styles.loadingContainer, { paddingTop: insets.top }]}>
        <Text style={styles.errorText}>{error}</Text>
      </View>
    );
  }

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: COLORS.background }}
      contentContainerStyle={[styles.scroll, { paddingTop: insets.top + 32, paddingBottom: insets.bottom + 40 }]}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.stepBadge}>
        <Text style={styles.stepText}>Step 5 of 5 — you're all set</Text>
      </View>

      <Text style={styles.heading}>Here's your number.</Text>

      <Animated.View style={{ opacity: fadeAnim, transform: [{ scale: scaleAnim }] }}>
        {/* Main safe to spend card */}
        <View style={styles.mainCard}>
          <Text style={styles.cardLabel}>Safe to spend</Text>
          <Text style={styles.bigNumber}>${safeToSpendDisplay}</Text>
          <Text style={styles.cardUntil}>Until {formattedDate}</Text>
          <Text style={styles.cardDays}>{daysAway} days from today</Text>
        </View>

        {savingsGoal > 0 && (
          <View style={styles.savingsCard}>
            <Text style={styles.savingsText}>
              💚 ${savingsDisplay} is already set aside in your Pocket.
            </Text>
          </View>
        )}

        <Text style={styles.bodyText}>
          We'll remind you every day so you always know where you stand.
        </Text>

        <AnimatedPressable
          style={[styles.goBtn, navigating && { opacity: 0.7 }]}
          onPress={handleGoToApp}
          disabled={navigating}
        >
          <Text style={styles.goBtnText}>Take me there 💚</Text>
        </AnimatedPressable>
      </Animated.View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    backgroundColor: COLORS.background,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 32,
  },
  loadingText: {
    fontSize: 17,
    color: COLORS.textSecondary,
    textAlign: 'center',
  },
  errorText: {
    fontSize: 15,
    color: COLORS.dangerText,
    textAlign: 'center',
    lineHeight: 22,
  },
  scroll: {
    paddingHorizontal: 24,
  },
  stepBadge: {
    alignSelf: 'flex-start',
    backgroundColor: COLORS.primary,
    borderRadius: 99,
    paddingHorizontal: 12,
    paddingVertical: 5,
    marginBottom: 20,
  },
  stepText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  heading: {
    fontSize: 28,
    fontWeight: '700',
    color: COLORS.text,
    letterSpacing: -0.5,
    textAlign: 'center',
    marginBottom: 32,
    lineHeight: 36,
  },
  mainCard: {
    backgroundColor: COLORS.primaryMuted,
    borderRadius: 24,
    padding: 32,
    alignItems: 'center',
    marginBottom: 16,
  },
  cardLabel: {
    fontSize: 13,
    color: COLORS.primary,
    fontWeight: '600',
    letterSpacing: 0.5,
    marginBottom: 8,
  },
  bigNumber: {
    fontSize: 52,
    fontWeight: '800',
    color: COLORS.primaryDark,
    letterSpacing: -2,
    marginBottom: 8,
  },
  cardUntil: {
    fontSize: 14,
    color: COLORS.primaryDark,
    fontWeight: '500',
    marginBottom: 4,
  },
  cardDays: {
    fontSize: 13,
    color: COLORS.primaryDark,
    opacity: 0.7,
  },
  savingsCard: {
    backgroundColor: COLORS.primaryMuted,
    borderRadius: 14,
    padding: 16,
    marginBottom: 16,
  },
  savingsText: {
    fontSize: 15,
    color: COLORS.primaryDark,
    fontWeight: '500',
    lineHeight: 22,
  },
  bodyText: {
    fontSize: 15,
    color: COLORS.textSecondary,
    textAlign: 'center',
    lineHeight: 24,
    marginBottom: 32,
    marginTop: 8,
  },
  goBtn: {
    backgroundColor: COLORS.primary,
    borderRadius: 12,
    paddingVertical: 18,
    alignItems: 'center',
  },
  goBtnText: {
    fontSize: 17,
    fontWeight: '700',
    color: '#FFFFFF',
  },
});
