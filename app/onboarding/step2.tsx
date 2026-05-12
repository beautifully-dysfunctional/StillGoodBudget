import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  Platform,
  KeyboardAvoidingView,
  Modal,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import DateTimePicker from '@react-native-community/datetimepicker';
import { COLORS } from '@/constants/Colors';
import { AnimatedPressable } from '@/components/AnimatedPressable';
import { createIncomeSource } from '@/utils/api';
import type { IncomeSource } from '@/types';

type Frequency = IncomeSource['frequency'];
type SourceType = IncomeSource['source_type'];

const FREQUENCIES: { label: string; value: Frequency }[] = [
  { label: 'Every week', value: 'weekly' },
  { label: 'Every two weeks', value: 'biweekly' },
  { label: 'Twice a month', value: '1st_and_15th' },
  { label: 'Once a month', value: 'monthly' },
  { label: 'Something else', value: 'custom' },
];

const SOURCE_TYPES: { label: string; value: SourceType }[] = [
  { label: 'Paycheck', value: 'paycheck' },
  { label: 'Side job', value: 'side_job' },
  { label: 'Child support', value: 'child_support' },
  { label: 'Disability', value: 'disability' },
  { label: 'Commission', value: 'commission' },
];

export default function OnboardingStep2() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const [frequency, setFrequency] = useState<Frequency | null>(null);
  const [amount, setAmount] = useState('');
  const [sourceType, setSourceType] = useState<SourceType | null>(null);
  const [nextPayDate, setNextPayDate] = useState<Date | null>(null);
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const canProceed = frequency !== null && amount.trim() !== '' && sourceType !== null && nextPayDate !== null;

  const formattedDate = nextPayDate
    ? nextPayDate.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })
    : 'Select a date';

  const handleNext = async () => {
    if (!canProceed) return;
    console.log('[Onboarding Step2] Tapped: Next — saving income source');
    setSaving(true);
    setError('');
    try {
      const source = await createIncomeSource({
        name: sourceType!,
        amount: parseFloat(amount),
        frequency: frequency!,
        next_pay_date: nextPayDate!.toISOString().split('T')[0],
        source_type: sourceType!,
      });
      console.log('[Onboarding Step2] Income source created:', source.id);
      router.push('/onboarding/step3');
    } catch (err) {
      console.error('[Onboarding Step2] Failed to save income source:', err);
      setError('Something went wrong. Try again.');
    } finally {
      setSaving(false);
    }
  };

  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: COLORS.background }}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <ScrollView
        contentContainerStyle={[styles.scroll, { paddingTop: insets.top + 24, paddingBottom: insets.bottom + 100 }]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.stepBadge}>
          <Text style={styles.stepText}>Step 1 of 5</Text>
        </View>

        <Text style={styles.heading}>When do you get paid?</Text>

        {/* Frequency */}
        <Text style={styles.sectionLabel}>How often?</Text>
        <View style={styles.chipRow}>
          {FREQUENCIES.map((f) => {
            const isSelected = frequency === f.value;
            return (
              <AnimatedPressable
                key={f.value}
                style={[styles.chip, isSelected && styles.chipSelected]}
                onPress={() => {
                  console.log(`[Onboarding Step2] Selected frequency: ${f.value}`);
                  setFrequency(f.value);
                }}
              >
                <Text style={[styles.chipText, isSelected && styles.chipTextSelected]}>
                  {f.label}
                </Text>
              </AnimatedPressable>
            );
          })}
        </View>

        {/* Amount */}
        <Text style={styles.sectionLabel}>How much is each paycheck?</Text>
        <View style={styles.amountRow}>
          <Text style={styles.dollarSign}>$</Text>
          <TextInput
            style={styles.amountInput}
            value={amount}
            onChangeText={setAmount}
            placeholder="0"
            placeholderTextColor={COLORS.textTertiary}
            keyboardType="decimal-pad"
          />
        </View>

        {/* Source type */}
        <Text style={styles.sectionLabel}>What kind of income?</Text>
        <View style={styles.chipRow}>
          {SOURCE_TYPES.map((s) => {
            const isSelected = sourceType === s.value;
            return (
              <AnimatedPressable
                key={s.value}
                style={[styles.chip, isSelected && styles.chipSelected]}
                onPress={() => {
                  console.log(`[Onboarding Step2] Selected source type: ${s.value}`);
                  setSourceType(s.value);
                }}
              >
                <Text style={[styles.chipText, isSelected && styles.chipTextSelected]}>
                  {s.label}
                </Text>
              </AnimatedPressable>
            );
          })}
        </View>

        {/* Date picker */}
        <Text style={styles.sectionLabel}>When is your next payday?</Text>
        <AnimatedPressable
          style={styles.dateBtn}
          onPress={() => {
            console.log('[Onboarding Step2] Tapped: Open date picker');
            setShowDatePicker(true);
          }}
        >
          <Text style={[styles.dateBtnText, !nextPayDate && { color: COLORS.textTertiary }]}>
            {formattedDate}
          </Text>
        </AnimatedPressable>

        {Platform.OS === 'ios' && showDatePicker && (
          <Modal transparent animationType="slide">
            <View style={styles.dateModalOverlay}>
              <View style={styles.dateModalCard}>
                <View style={styles.dateModalHeader}>
                  <Text style={styles.dateModalTitle}>Select payday</Text>
                  <AnimatedPressable
                    onPress={() => setShowDatePicker(false)}
                    style={styles.dateModalDone}
                  >
                    <Text style={styles.dateModalDoneText}>Done</Text>
                  </AnimatedPressable>
                </View>
                <DateTimePicker
                  value={nextPayDate || tomorrow}
                  mode="date"
                  display="spinner"
                  minimumDate={tomorrow}
                  onChange={(_, date) => {
                    if (date) {
                      console.log('[Onboarding Step2] Date selected:', date.toISOString());
                      setNextPayDate(date);
                    }
                  }}
                />
              </View>
            </View>
          </Modal>
        )}

        {Platform.OS === 'android' && showDatePicker && (
          <DateTimePicker
            value={nextPayDate || tomorrow}
            mode="date"
            display="default"
            minimumDate={tomorrow}
            onChange={(_, date) => {
              setShowDatePicker(false);
              if (date) {
                console.log('[Onboarding Step2] Date selected:', date.toISOString());
                setNextPayDate(date);
              }
            }}
          />
        )}

        {error ? (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>{error}</Text>
          </View>
        ) : null}
      </ScrollView>

      {/* Fixed bottom button */}
      <View style={[styles.bottomBar, { paddingBottom: insets.bottom + 16 }]}>
        <AnimatedPressable
          style={[styles.nextBtn, !canProceed && { opacity: 0.4 }]}
          onPress={handleNext}
          disabled={!canProceed || saving}
        >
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
    marginBottom: 28,
    lineHeight: 34,
  },
  sectionLabel: {
    fontSize: 15,
    fontWeight: '600',
    color: COLORS.text,
    marginBottom: 12,
    marginTop: 8,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 24,
  },
  chip: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 99,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  chipSelected: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  chipText: {
    fontSize: 14,
    fontWeight: '500',
    color: COLORS.textSecondary,
  },
  chipTextSelected: {
    color: '#FFFFFF',
    fontWeight: '600',
  },
  amountRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 16,
    marginBottom: 24,
  },
  dollarSign: {
    fontSize: 24,
    fontWeight: '600',
    color: COLORS.textSecondary,
    marginRight: 4,
  },
  amountInput: {
    flex: 1,
    fontSize: 28,
    fontWeight: '700',
    color: COLORS.text,
    paddingVertical: 16,
  },
  dateBtn: {
    backgroundColor: COLORS.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 16,
    paddingVertical: 16,
    marginBottom: 24,
  },
  dateBtnText: {
    fontSize: 16,
    color: COLORS.text,
    fontWeight: '500',
  },
  dateModalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
    justifyContent: 'flex-end',
  },
  dateModalCard: {
    backgroundColor: COLORS.background,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingBottom: 32,
  },
  dateModalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  dateModalTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.text,
  },
  dateModalDone: {
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  dateModalDoneText: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.primary,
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
