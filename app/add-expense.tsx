import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Animated,
  Platform,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CheckCircle, AlertCircle, Loader } from 'lucide-react-native';
import { useAuth } from '@/contexts/AuthContext';
import { createExpense, getCurrentCycle } from '@/utils/api';
import { COLORS } from '@/constants/Colors';

type Status = 'logging' | 'success' | 'error' | 'unauthenticated';

export default function AddExpenseScreen() {
  const { amount: amountParam, note: noteParam } = useLocalSearchParams<{
    amount: string;
    note: string;
  }>();
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();

  const [status, setStatus] = useState<Status>('logging');
  const [errorMessage, setErrorMessage] = useState('');

  const parsedAmount = Number(amountParam ?? '0');
  const parsedNote = String(noteParam ?? '');
  const amountDisplay = isNaN(parsedAmount) ? '0.00' : parsedAmount.toFixed(2);

  // Animations
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const scaleAnim = useRef(new Animated.Value(0.85)).current;
  const spinAnim = useRef(new Animated.Value(0)).current;

  // Spin animation for loader
  useEffect(() => {
    const spin = Animated.loop(
      Animated.timing(spinAnim, {
        toValue: 1,
        duration: 900,
        useNativeDriver: true,
      })
    );
    spin.start();
    return () => spin.stop();
  }, [spinAnim]);

  // Entrance fade
  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 350,
        useNativeDriver: true,
      }),
      Animated.spring(scaleAnim, {
        toValue: 1,
        useNativeDriver: true,
        speed: 14,
        bounciness: 6,
      }),
    ]).start();
  }, [fadeAnim, scaleAnim]);

  // Main effect: wait for auth, then log expense
  useEffect(() => {
    if (authLoading) return;

    if (!user) {
      console.log('[AddExpense] No authenticated user — redirecting to /auth');
      setStatus('unauthenticated');
      // Redirect to auth after a brief moment so the user sees the screen
      const t = setTimeout(() => {
        router.replace('/auth');
      }, 1500);
      return () => clearTimeout(t);
    }

    if (isNaN(parsedAmount) || parsedAmount <= 0) {
      console.log('[AddExpense] Invalid amount param:', amountParam);
      setStatus('error');
      setErrorMessage('Invalid amount. Please try again via Siri.');
      return undefined;
    }

    const voiceSource = Platform.OS === 'android' ? 'Google Assistant' : 'Siri';
    console.log(`[AddExpense] Logging expense via ${voiceSource} deep link — amount:`, parsedAmount, 'note:', parsedNote);

    async function logExpense() {
      try {
        // Fetch the active paycheck cycle so we can attach the expense to it
        console.log('[AddExpense] Fetching current paycheck cycle');
        const cycle = await getCurrentCycle();
        console.log('[AddExpense] Current cycle id:', cycle.id);

        console.log('[AddExpense] Calling createExpense');
        await createExpense({
          amount: parsedAmount,
          note: parsedNote || null,
          paycheck_cycle_id: cycle.id,
        });

        console.log('[AddExpense] Expense logged successfully — amount:', parsedAmount, 'note:', parsedNote);
        setStatus('success');

        // Auto-dismiss to home after 2.5 s
        setTimeout(() => {
          console.log('[AddExpense] Auto-dismissing to home');
          router.replace('/(tabs)');
        }, 2500);
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Unknown error';
        console.error('[AddExpense] Failed to log expense:', msg);
        setStatus('error');
        setErrorMessage(msg);
      }
    }

    void logExpense();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authLoading, user]);

  const spinInterpolate = spinAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg'],
  });

  const statusConfig = {
    logging: {
      icon: (
        <Animated.View style={{ transform: [{ rotate: spinInterpolate }] }}>
          <Loader size={48} color={COLORS.primary} strokeWidth={2} />
        </Animated.View>
      ),
      title: 'Logging expense…',
      subtitle: parsedNote
        ? `Recording $${amountDisplay} at ${parsedNote}`
        : `Recording $${amountDisplay}`,
      iconBg: COLORS.primaryMuted,
    },
    success: {
      icon: <CheckCircle size={48} color={COLORS.primary} strokeWidth={2} />,
      title: `$${amountDisplay} logged`,
      subtitle: parsedNote ? `Expense at ${parsedNote} saved to your cycle` : 'Expense saved to your cycle',
      iconBg: COLORS.primaryMuted,
    },
    error: {
      icon: <AlertCircle size={48} color='#DC2626' strokeWidth={2} />,
      title: 'Could not log expense',
      subtitle: errorMessage || 'Something went wrong. Please try again.',
      iconBg: '#FEE2E2',
    },
    unauthenticated: {
      icon: <AlertCircle size={48} color='#D97706' strokeWidth={2} />,
      title: 'Sign in required',
      subtitle: 'Redirecting you to sign in…',
      iconBg: '#FEF3C7',
    },
  };

  const config = statusConfig[status];

  return (
    <SafeAreaView style={styles.safeArea}>
      <Animated.View
        style={[
          styles.container,
          { opacity: fadeAnim, transform: [{ scale: scaleAnim }] },
        ]}
      >
        {/* Voice assistant badge — Siri on iOS, Google Assistant on Android */}
        <View style={styles.siriBadge}>
          <Text style={styles.siriBadgeText}>
            {Platform.OS === 'android' ? 'Hey Google' : 'Hey Siri'}
          </Text>
        </View>

        {/* Icon circle */}
        <View style={[styles.iconCircle, { backgroundColor: config.iconBg }]}>
          {config.icon}
        </View>

        {/* Text */}
        <Text style={styles.title}>{config.title}</Text>
        <Text style={styles.subtitle}>{config.subtitle}</Text>

        {/* Amount pill */}
        {(status === 'logging' || status === 'success') && (
          <View style={styles.amountPill}>
            <Text style={styles.amountText}>${amountDisplay}</Text>
            {parsedNote ? <Text style={styles.noteText}>{parsedNote}</Text> : null}
          </View>
        )}

        {/* Dismiss hint */}
        {status === 'success' && (
          <Text style={styles.dismissHint}>Returning to Still Good…</Text>
        )}
      </Animated.View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
    gap: 16,
  },
  siriBadge: {
    backgroundColor: COLORS.primaryMuted,
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 6,
    marginBottom: 8,
  },
  siriBadgeText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.primary,
    letterSpacing: 0.5,
    textTransform: 'uppercase',
  },
  iconCircle: {
    width: 96,
    height: 96,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  title: {
    fontSize: 24,
    fontWeight: '700',
    color: COLORS.text,
    textAlign: 'center',
    letterSpacing: -0.3,
  },
  subtitle: {
    fontSize: 15,
    color: COLORS.textSecondary,
    textAlign: 'center',
    lineHeight: 22,
    maxWidth: 280,
  },
  amountPill: {
    marginTop: 8,
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    paddingHorizontal: 20,
    paddingVertical: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 4,
    // subtle shadow
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.05,
        shadowRadius: 8,
      },
      android: { elevation: 2 },
    }),
  },
  amountText: {
    fontSize: 28,
    fontWeight: '800',
    color: COLORS.primary,
    letterSpacing: -0.5,
  },
  noteText: {
    fontSize: 14,
    color: COLORS.textSecondary,
    fontWeight: '500',
  },
  dismissHint: {
    marginTop: 8,
    fontSize: 13,
    color: COLORS.textTertiary,
  },
});
