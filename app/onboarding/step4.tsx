import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  Modal,
  Switch,
  LayoutAnimation,
  Platform,
  UIManager,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Trash2 } from 'lucide-react-native';
import { COLORS } from '@/constants/Colors';
import { AnimatedPressable } from '@/components/AnimatedPressable';
import { createBill, deleteBill } from '@/utils/api';
import type { Bill } from '@/types';

if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

export default function OnboardingStep4() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const [bills, setBills] = useState<Bill[]>([]);
  const [showModal, setShowModal] = useState(false);
  const [billName, setBillName] = useState('');
  const [billAmount, setBillAmount] = useState('');
  const [billDueDay, setBillDueDay] = useState('');
  const [billAutoPay, setBillAutoPay] = useState(false);
  const [addingBill, setAddingBill] = useState(false);
  const [modalError, setModalError] = useState('');

  const openModal = () => {
    console.log('[Onboarding Step4] Tapped: Add a bill');
    setBillName('');
    setBillAmount('');
    setBillDueDay('');
    setBillAutoPay(false);
    setModalError('');
    setShowModal(true);
  };

  const handleAddBill = async () => {
    if (!billName.trim() || !billAmount.trim() || !billDueDay.trim()) {
      setModalError('Please fill in all fields.');
      return;
    }
    const dueDay = parseInt(billDueDay, 10);
    if (isNaN(dueDay) || dueDay < 1 || dueDay > 31) {
      setModalError('Due day must be between 1 and 31.');
      return;
    }
    console.log('[Onboarding Step4] Adding bill:', billName);
    setAddingBill(true);
    setModalError('');
    try {
      const newBill = await createBill({
        name: billName.trim(),
        amount: parseFloat(billAmount),
        due_day: dueDay,
        is_auto_pay: billAutoPay,
        is_paid: false,
      });
      LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
      setBills((prev) => [...prev, newBill]);
      setShowModal(false);
      console.log('[Onboarding Step4] Bill added:', newBill.id);
    } catch (err) {
      console.error('[Onboarding Step4] Failed to add bill:', err);
      setModalError('Something went wrong. Try again.');
    } finally {
      setAddingBill(false);
    }
  };

  const handleDeleteBill = async (id: string) => {
    console.log('[Onboarding Step4] Deleting bill:', id);
    try {
      await deleteBill(id);
      LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
      setBills((prev) => prev.filter((b) => b.id !== id));
    } catch (err) {
      console.error('[Onboarding Step4] Failed to delete bill:', err);
    }
  };

  const handleDone = () => {
    console.log('[Onboarding Step4] Tapped: Done — proceeding to step5');
    router.push('/onboarding/step5');
  };

  const ordinal = (n: number) => {
    const s = ['th', 'st', 'nd', 'rd'];
    const v = n % 100;
    return n + (s[(v - 20) % 10] || s[v] || s[0]);
  };

  return (
    <View style={{ flex: 1, backgroundColor: COLORS.background }}>
      <ScrollView
        contentContainerStyle={[styles.scroll, { paddingTop: insets.top + 24, paddingBottom: insets.bottom + 140 }]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.stepBadge}>
          <Text style={styles.stepText}>Step 3 of 5</Text>
        </View>

        <Text style={styles.heading}>What bills do you have?</Text>
        <Text style={styles.subtext}>Add anything you pay regularly. You can always add more later.</Text>

        {bills.length === 0 ? (
          <View style={styles.emptyState}>
            <Text style={styles.emptyText}>No bills yet — add your first one below 👇</Text>
          </View>
        ) : (
          <View style={styles.billsList}>
            {bills.map((bill) => (
              <View key={bill.id} style={styles.billCard}>
                <View style={styles.billInfo}>
                  <Text style={styles.billName}>{bill.name}</Text>
                  <View style={styles.billMeta}>
                    <Text style={styles.billAmount}>${Number(bill.amount).toFixed(2)}</Text>
                    <Text style={styles.billDue}>· Due on the {ordinal(bill.due_day)}</Text>
                    {bill.is_auto_pay && (
                      <View style={styles.autoBadge}>
                        <Text style={styles.autoBadgeText}>Auto-pay</Text>
                      </View>
                    )}
                  </View>
                </View>
                <AnimatedPressable
                  onPress={() => handleDeleteBill(bill.id)}
                  style={styles.deleteBtn}
                  accessibilityLabel="Delete bill"
                >
                  <Trash2 size={18} color={COLORS.dangerText} />
                </AnimatedPressable>
              </View>
            ))}
          </View>
        )}

        <AnimatedPressable style={styles.addBtn} onPress={openModal}>
          <Text style={styles.addBtnText}>+ Add a bill</Text>
        </AnimatedPressable>
      </ScrollView>

      <View style={[styles.bottomBar, { paddingBottom: insets.bottom + 16 }]}>
        <AnimatedPressable style={styles.doneBtn} onPress={handleDone}>
          <Text style={styles.doneBtnText}>Done, show me my number →</Text>
        </AnimatedPressable>
        <Text style={styles.doneHint}>You can add more bills anytime</Text>
      </View>

      {/* Add bill modal */}
      <Modal visible={showModal} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={[styles.modalCard, { paddingBottom: insets.bottom + 24 }]}>
            <Text style={styles.modalTitle}>Add a bill</Text>

            <Text style={styles.inputLabel}>Name</Text>
            <TextInput
              style={styles.input}
              value={billName}
              onChangeText={setBillName}
              placeholder="e.g. Rent, Netflix, Car payment"
              placeholderTextColor={COLORS.textTertiary}
            />

            <Text style={styles.inputLabel}>Amount</Text>
            <View style={styles.amountRow}>
              <Text style={styles.dollarSign}>$</Text>
              <TextInput
                style={[styles.input, { flex: 1, borderWidth: 0, paddingHorizontal: 0 }]}
                value={billAmount}
                onChangeText={setBillAmount}
                placeholder="0.00"
                placeholderTextColor={COLORS.textTertiary}
                keyboardType="decimal-pad"
              />
            </View>

            <Text style={styles.inputLabel}>Due day (1–31)</Text>
            <TextInput
              style={styles.input}
              value={billDueDay}
              onChangeText={setBillDueDay}
              placeholder="e.g. 15"
              placeholderTextColor={COLORS.textTertiary}
              keyboardType="number-pad"
            />

            <View style={styles.switchRow}>
              <View>
                <Text style={styles.switchLabel}>Auto-pay</Text>
                <Text style={styles.switchHelper}>Paid automatically each month</Text>
              </View>
              <Switch
                value={billAutoPay}
                onValueChange={(v) => {
                  console.log('[Onboarding Step4] Auto-pay toggled:', v);
                  setBillAutoPay(v);
                }}
                trackColor={{ false: COLORS.surfaceSecondary, true: COLORS.primary }}
                thumbColor="#FFFFFF"
              />
            </View>

            {modalError ? (
              <View style={styles.errorBox}>
                <Text style={styles.errorText}>{modalError}</Text>
              </View>
            ) : null}

            <AnimatedPressable
              style={[styles.modalAddBtn, addingBill && { opacity: 0.7 }]}
              onPress={handleAddBill}
              disabled={addingBill}
            >
              <Text style={styles.modalAddBtnText}>{addingBill ? 'Adding...' : 'Add bill'}</Text>
            </AnimatedPressable>

            <AnimatedPressable
              style={styles.modalCancelBtn}
              onPress={() => {
                console.log('[Onboarding Step4] Tapped: Cancel add bill');
                setShowModal(false);
              }}
            >
              <Text style={styles.modalCancelText}>Cancel</Text>
            </AnimatedPressable>
          </View>
        </View>
      </Modal>
    </View>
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
  emptyState: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: 32,
    alignItems: 'center',
    marginBottom: 20,
  },
  emptyText: {
    fontSize: 15,
    color: COLORS.textSecondary,
    textAlign: 'center',
    lineHeight: 22,
  },
  billsList: {
    gap: 10,
    marginBottom: 20,
  },
  billCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  billInfo: {
    flex: 1,
  },
  billName: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.text,
    marginBottom: 4,
  },
  billMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  billAmount: {
    fontSize: 14,
    color: COLORS.textSecondary,
    fontWeight: '500',
  },
  billDue: {
    fontSize: 14,
    color: COLORS.textSecondary,
  },
  autoBadge: {
    backgroundColor: COLORS.plus,
    borderRadius: 99,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  autoBadgeText: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.plusText,
  },
  deleteBtn: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addBtn: {
    borderWidth: 1.5,
    borderColor: COLORS.primary,
    borderRadius: 12,
    paddingVertical: 16,
    alignItems: 'center',
    marginBottom: 16,
  },
  addBtnText: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.primary,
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
    alignItems: 'center',
  },
  doneBtn: {
    backgroundColor: COLORS.primary,
    borderRadius: 12,
    paddingVertical: 16,
    alignItems: 'center',
    width: '100%',
    marginBottom: 8,
  },
  doneBtnText: {
    fontSize: 17,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  doneHint: {
    fontSize: 13,
    color: COLORS.textTertiary,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
    justifyContent: 'flex-end',
  },
  modalCard: {
    backgroundColor: COLORS.background,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 24,
    paddingTop: 24,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: COLORS.text,
    marginBottom: 20,
  },
  inputLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.text,
    marginBottom: 6,
  },
  input: {
    backgroundColor: COLORS.surface,
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 16,
    color: COLORS.text,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 16,
  },
  amountRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 16,
    marginBottom: 16,
  },
  dollarSign: {
    fontSize: 18,
    fontWeight: '600',
    color: COLORS.textSecondary,
    marginRight: 4,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 20,
  },
  switchLabel: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.text,
  },
  switchHelper: {
    fontSize: 13,
    color: COLORS.textSecondary,
    marginTop: 2,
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
  modalAddBtn: {
    backgroundColor: COLORS.primary,
    borderRadius: 12,
    paddingVertical: 16,
    alignItems: 'center',
    marginBottom: 12,
  },
  modalAddBtnText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  modalCancelBtn: {
    paddingVertical: 12,
    alignItems: 'center',
  },
  modalCancelText: {
    fontSize: 16,
    color: COLORS.textSecondary,
  },
});
