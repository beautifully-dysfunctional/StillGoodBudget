import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { COLORS } from '@/constants/Colors';
import { AnimatedPressable } from '@/components/AnimatedPressable';
import { updateBudget, listIncomeSources, listBills } from '@/utils/api';

interface BudgetField {
  key: 'food' | 'gas' | 'buffer' | 'savings';
  label: string;
  helper: string;
  defaultValue: string;
}

const FIELDS: BudgetField[] = [
  { key: 'food', label: 'Food and groceries', helper: 'How much do you spend on food until next payday?', defaultValue: '150' },
  { key: 'gas', label: 'Gas and travel', helper: 'Fuel, bus, rideshare — getting around', defaultValue: '80' },
  { key: 'buffer', label: 'Spending buffer', helper: 'A little cushion for unexpected things', defaultValue: '50' },
  { key: 'savings', label: 'Savings goal', helper: 'Amount you want to set aside from this paycheck. Goes into your Pocket.', defaultValue: '0' },
];

export default function OnboardingStep3() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const [values, setValues] = useState<Record<string, string>>({
    food: '150',
    gas: '80',
    buffer: '50',
    savings: '0',
  });
  const [incomeAmount, setIncomeAmount] = useState(0);
  const [billsTotal, setBillsTotal] = useState(0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([listIncomeSources(), listBills()])
      .then(([sources, bills]) => {
        if (sources.length > 0) setIncomeAmount(Number(sources[0].amount));
        const total = bills.reduce((sum, b) => sum + Number(b.amount), 0);
        setBillsTotal(total);
      })
      .catch((err) => console.error('[Onboarding Step3] Failed to load data:', err));
  }, []);

  const food = parseFloat(values.food) || 0;
  const gas = parseFloat(values.gas) || 0;
  const buffer = parseFloat(values.buffer) || 0;
  const savings = parseFloat(values.savings) || 0;
  const safeToSpend = Math.max(0, incomeAmount - food - gas - buffer - savings - billsTotal);
  const safeToSpendDisplay = Math.floor(safeToSpend).toString();

  const handleNext = async () => {
    console.log('[Onboarding Step3] Tapped: Next — saving budget');
    setSaving(true);
    setError('');
    try {
      await updateBudget({
        food_budget: food,
        gas_budget: gas,
        spending_buffer: buffer,
        savings_goal: savings,
      });
      console.log('[Onboarding Step3] Budget saved');
      router.push('/onboarding/step4');
    } catch (err) {
      console.error('[Onboarding Step3] Failed to save budget:', err);
      setError('Something went wrong. Try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: COLORS.background }}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <ScrollView
        contentContainerStyle={[styles.scroll, { paddingTop: insets.top + 24, paddingBottom: insets.bottom + 120 }]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.stepBadge}>
          <Text style={styles.stepText}>Step 2 of 5</Text>
        </View>

        <Text style={styles.heading}>Set your spending budgets</Text>
        <Text style={styles.subtext}>Rough estimates are fine — change them any time</Text>

        {FIELDS.map((field) => (
          <View key={field.key} style={styles.fieldRow}>
            <View style={styles.fieldLabels}>
              <Text style={styles.fieldLabel}>{field.label}</Text>
              <Text style={styles.fieldHelper}>{field.helper}</Text>
            </View>
            <View style={styles.inputRow}>
              <Text style={styles.dollarSign}>$</Text>
              <TextInput
                style={styles.input}
                value={values[field.key]}
                onChangeText={(v) => setValues((prev) => ({ ...prev, [field.key]: v }))}
                keyboardType="decimal-pad"
                placeholder="0"
                placeholderTextColor={COLORS.textTertiary}
              />
            </View>
            {field.key === 'savings' && (
              <Text style={styles.savingsNote}>
                Even $5 counts. This subtracts from your safe to spend to protect it.
              </Text>
            )}
          </View>
        ))}

        {/* Live preview */}
        <View style={styles.previewCard}>
          <Text style={styles.previewLabel}>Safe to spend estimate</Text>
          <Text style={styles.previewAmount}>${safeToSpendDisplay}</Text>
          <Text style={styles.previewSub}>until your next payday</Text>
        </View>

        {error ? (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>{error}</Text>
          </View>
        ) : null}
      </ScrollView>

      <View style={[styles.bottomBar, { paddingBottom: insets.bottom + 16 }]}>
        <AnimatedPressable style={styles.nextBtn} onPress={handleNext} disabled={saving}>
          <Text style={styles.nextBtnText}>{saving ? 'Saving...' : 'Next →'}</Text>
        </AnimatedPressable>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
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
    fontSize: 26,
    fontWeight: '700',
    color: COLORS.text,
    letterSpacing: -0.5,
    marginBottom: 8,
    lineHeight: 34,
  },
  subtext: {
    fontSize: 15,
    color: COLORS.textSecondary,
    marginBottom: 28,
    lineHeight: 22,
  },
  fieldRow: {
    marginBottom: 24,
  },
  fieldLabels: {
    marginBottom: 10,
  },
  fieldLabel: {
    fontSize: 17,
    fontWeight: '600',
    color: COLORS.text,
    marginBottom: 3,
  },
  fieldHelper: {
    fontSize: 14,
    color: COLORS.textSecondary,
    lineHeight: 20,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 16,
  },
  dollarSign: {
    fontSize: 20,
    fontWeight: '600',
    color: COLORS.textSecondary,
    marginRight: 4,
  },
  input: {
    flex: 1,
    fontSize: 22,
    fontWeight: '700',
    color: COLORS.text,
    paddingVertical: 14,
  },
  savingsNote: {
    fontSize: 13,
    color: COLORS.primary,
    marginTop: 6,
    lineHeight: 18,
  },
  previewCard: {
    backgroundColor: COLORS.primaryMuted,
    borderRadius: 20,
    padding: 24,
    alignItems: 'center',
    marginTop: 8,
    marginBottom: 16,
  },
  previewLabel: {
    fontSize: 13,
    color: COLORS.primary,
    fontWeight: '600',
    letterSpacing: 0.5,
    marginBottom: 8,
  },
  previewAmount: {
    fontSize: 48,
    fontWeight: '800',
    color: COLORS.primaryDark,
    letterSpacing: -1,
  },
  previewSub: {
    fontSize: 14,
    color: COLORS.primaryDark,
    marginTop: 4,
    opacity: 0.7,
  },
  errorBox: {
    backgroundColor: COLORS.danger,
    borderRadius: 10,
    padding: 12,
    marginBottom: 16,
  },
  errorText: {
    fontSize: 14,
    color: COLORS.dangerText,
  },
  bottomBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 24,
    paddingTop: 16,
    backgroundColor: COLORS.background,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  nextBtn: {
    backgroundColor: COLORS.primary,
    borderRadius: 12,
    paddingVertical: 16,
    alignItems: 'center',
  },
  nextBtnText: {
    fontSize: 17,
    fontWeight: '700',
    color: '#FFFFFF',
  },
});
