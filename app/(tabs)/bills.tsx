import React, { useState, useCallback, useRef, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  Modal,
  Switch,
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
import { AnimatedPressable, PlusBadge } from '@/components/AnimatedPressable';
import { ListSkeleton } from '@/components/SkeletonLoader';
import { listBills, createBill, updateBill, deleteBill, getBillSuggestions, confirmBillSuggestion, dismissBillSuggestion } from '@/utils/api';
import { useSubscription } from '@/contexts/SubscriptionContext';
import type { Bill, BillSuggestion } from '@/types';

if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

function formatMoney(amount: number): string {
  return '$' + Math.max(0, amount).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function haptic(type: 'light' | 'medium') {
  if (Platform.OS === 'web') return;
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const Haptics = require('expo-haptics');
  if (type === 'light') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  if (type === 'medium') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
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

function ordinal(n: number): string {
  const s = ['th', 'st', 'nd', 'rd'];
  const v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
}

export default function BillsScreen() {
  const insets = useSafeAreaInsets();
  const { isPlus } = useSubscription();
  const [bills, setBills] = useState<Bill[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [suggestions, setSuggestions] = useState<BillSuggestion[]>([]);

  const [showModal, setShowModal] = useState(false);
  const [billName, setBillName] = useState('');
  const [billAmount, setBillAmount] = useState('');
  const [billDueDay, setBillDueDay] = useState('');
  const [billAutoPay, setBillAutoPay] = useState(false);
  const [addingBill, setAddingBill] = useState(false);
  const [modalError, setModalError] = useState('');

  const loadBills = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    setError('');
    console.log('[Bills] Fetching bills and suggestions');
    try {
      const [data, suggestionData] = await Promise.all([
        listBills(),
        getBillSuggestions().catch(() => [] as BillSuggestion[]),
      ]);
      setBills(data);
      const activeSuggestions = suggestionData.filter((s) => !s.is_dismissed);
      setSuggestions(activeSuggestions);
      console.log('[Bills] Loaded', data.length, 'bills,', activeSuggestions.length, 'suggestions');
    } catch (err) {
      console.error('[Bills] Failed to load bills:', err);
      setError('Couldn\'t load your info. Pull down to try again.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(useCallback(() => { loadBills(); }, [loadBills]));

  const handleConfirmSuggestion = async (suggestion: BillSuggestion) => {
    console.log('[Bills] Tapped: Confirm suggestion —', suggestion.merchant_name);
    try {
      const result = await confirmBillSuggestion(suggestion.id);
      console.log('[Bills] Suggestion confirmed, bill created:', result.bill.id);
      setSuggestions((prev) => prev.filter((s) => s.id !== suggestion.id));
      setBills((prev) => [...prev, result.bill]);
    } catch (err) {
      console.error('[Bills] Failed to confirm suggestion:', err);
    }
  };

  const handleDismissSuggestion = async (suggestion: BillSuggestion) => {
    console.log('[Bills] Tapped: Skip suggestion —', suggestion.merchant_name);
    try {
      await dismissBillSuggestion(suggestion.id);
      setSuggestions((prev) => prev.filter((s) => s.id !== suggestion.id));
    } catch (err) {
      console.error('[Bills] Failed to dismiss suggestion:', err);
    }
  };

  const openModal = () => {
    console.log('[Bills] Tapped: Add a bill');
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
    console.log('[Bills] Adding bill:', billName);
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
      console.log('[Bills] Bill added:', newBill.id);
    } catch (err) {
      console.error('[Bills] Failed to add bill:', err);
      setModalError('Something went wrong. Try again.');
    } finally {
      setAddingBill(false);
    }
  };

  const handleTogglePaid = async (bill: Bill) => {
    const newPaid = !bill.is_paid;
    console.log(`[Bills] Tapped: Toggle paid for ${bill.name} → ${newPaid}`);
    try {
      const updated = await updateBill(bill.id, { is_paid: newPaid });
      if (newPaid) {
        haptic('light');
        LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
      }
      setBills((prev) => prev.map((b) => (b.id === bill.id ? updated : b)));
    } catch (err) {
      console.error('[Bills] Failed to toggle paid:', err);
    }
  };

  const handleDeleteBill = async (id: string) => {
    console.log('[Bills] Tapped: Delete bill:', id);
    try {
      await deleteBill(id);
      haptic('light');
      LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
      setBills((prev) => prev.filter((b) => b.id !== id));
    } catch (err) {
      console.error('[Bills] Failed to delete bill:', err);
    }
  };

  const totalAmount = bills.reduce((sum, b) => sum + Number(b.amount), 0);
  const totalFormatted = formatMoney(totalAmount);
  const suggestionCount = suggestions.length;
  const suggestionCountLabel = suggestionCount === 1 ? '1 recurring charge' : `${suggestionCount} recurring charges`;

  const isAddDisabled = addingBill || !billName.trim() || !billAmount.trim() || !billDueDay.trim();

  if (loading) {
    return (
      <View style={[styles.container, { paddingTop: insets.top + 20 }]}>
        <Text style={styles.heading}>Bills</Text>
        <ListSkeleton count={3} />
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: COLORS.background }}>
      <ScrollView
        contentContainerStyle={[styles.scroll, { paddingTop: insets.top + 20, paddingBottom: 120 }]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); loadBills(true); }} tintColor={COLORS.primary} />
        }
      >
        <Text style={styles.heading}>Bills</Text>

        {bills.length > 0 && (
          <View style={styles.totalBadge}>
            <Text style={styles.totalText}>Total: {totalFormatted}/cycle</Text>
          </View>
        )}

        {/* Bill suggestions banner */}
        {suggestionCount > 0 && (
          <View style={styles.suggestionBanner}>
            <View style={styles.suggestionHeader}>
              <View style={styles.suggestionTitleRow}>
                <Text style={styles.suggestionTitle}>
                  <Text>✨ </Text>
                  <Text>We found {suggestionCountLabel}</Text>
                </Text>
                <PlusBadge isPlus={isPlus} marginLeft={8} />
              </View>
              <Text style={styles.suggestionSubtitle}>Are these bills?</Text>
            </View>
            {suggestions.map((suggestion) => {
              const suggestionFormatted = formatMoney(Number(suggestion.amount));
              const dueDayText = suggestion.estimated_due_day
                ? `Est. due ${ordinal(suggestion.estimated_due_day)}`
                : 'Due day unknown';
              const occurrenceText = `Appears ${suggestion.occurrence_count} time${suggestion.occurrence_count === 1 ? '' : 's'}`;
              const suggestionMeta = `${occurrenceText} · ${dueDayText}`;
              return (
                <View key={suggestion.id} style={styles.suggestionCard}>
                  <View style={styles.suggestionCardTop}>
                    <Text style={styles.suggestionMerchant}>{suggestion.merchant_name}</Text>
                    <Text style={styles.suggestionAmount}>{suggestionFormatted}</Text>
                  </View>
                  <Text style={styles.suggestionMeta}>{suggestionMeta}</Text>
                  <View style={styles.suggestionBtns}>
                    <AnimatedPressable
                      style={styles.suggestionConfirmBtn}
                      onPress={() => handleConfirmSuggestion(suggestion)}
                    >
                      <Text style={styles.suggestionConfirmText}>Yes, it's a bill</Text>
                    </AnimatedPressable>
                    <AnimatedPressable
                      style={styles.suggestionSkipBtn}
                      onPress={() => handleDismissSuggestion(suggestion)}
                    >
                      <Text style={styles.suggestionSkipText}>Skip</Text>
                    </AnimatedPressable>
                  </View>
                </View>
              );
            })}
          </View>
        )}

        {error ? (
          <View style={styles.errorCard}>
            <Text style={styles.errorCardText}>{error}</Text>
            <AnimatedPressable style={styles.retryBtn} onPress={() => loadBills()}>
              <Text style={styles.retryBtnText}>Try again</Text>
            </AnimatedPressable>
          </View>
        ) : null}

        {bills.length === 0 ? (
          <View style={styles.emptyState}>
            <Text style={styles.emptyIcon}>📋</Text>
            <Text style={styles.emptyTitle}>No bills yet — add your first one 👇</Text>
            <Text style={styles.emptySubtitle}>You can always add more later.</Text>
          </View>
        ) : (
          <View style={styles.billsList}>
            {bills.map((bill, i) => {
              const billFormatted = formatMoney(Number(bill.amount));
              const dueText = `Due on the ${ordinal(bill.due_day)}`;
              const paidLabel = bill.is_paid ? 'Mark unpaid' : 'Mark paid';
              const toggleA11yLabel = bill.is_paid ? 'Mark as unpaid' : 'Mark as paid';
              return (
                <AnimatedListItem key={bill.id} index={i}>
                  <View style={styles.billCard}>
                    <View style={styles.billTop}>
                      <View style={styles.billInfo}>
                        <Text style={styles.billName}>{bill.name}</Text>
                        <Text style={styles.billAmount}>{billFormatted}</Text>
                      </View>
                      <AnimatedPressable
                        onPress={() => handleDeleteBill(bill.id)}
                        style={styles.deleteBtn}
                        accessibilityLabel="Delete bill"
                      >
                        <Trash2 size={18} color={COLORS.textTertiary} />
                      </AnimatedPressable>
                    </View>
                    <View style={styles.billBottom}>
                      <Text style={styles.billDue}>{dueText}</Text>
                      <View style={styles.billBadges}>
                        {bill.is_auto_pay && (
                          <View style={styles.autoBadge}>
                            <Text style={styles.autoBadgeText}>Auto-pay</Text>
                          </View>
                        )}
                        {bill.is_paid && (
                          <View style={styles.paidBadge}>
                            <Text style={styles.paidBadgeText}>Paid</Text>
                          </View>
                        )}
                      </View>
                    </View>
                    <AnimatedPressable
                      style={[styles.togglePaidBtn, bill.is_paid && styles.togglePaidBtnActive]}
                      accessibilityLabel={toggleA11yLabel}
                      onPress={() => handleTogglePaid(bill)}
                    >
                      <Text style={[styles.togglePaidText, bill.is_paid && styles.togglePaidTextActive]}>
                        {paidLabel}
                      </Text>
                    </AnimatedPressable>
                  </View>
                </AnimatedListItem>
              );
            })}
          </View>
        )}

        <AnimatedPressable style={styles.addBtn} onPress={openModal}>
          <Text style={styles.addBtnText}>+ Add a bill</Text>
        </AnimatedPressable>
      </ScrollView>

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
                  console.log('[Bills] Auto-pay toggled:', v);
                  setBillAutoPay(v);
                }}
                trackColor={{ false: COLORS.surfaceSecondary, true: COLORS.primary }}
                thumbColor="#FFFFFF"
              />
            </View>

            {modalError ? (
              <View style={styles.modalErrorBox}>
                <Text style={styles.modalErrorText}>{modalError}</Text>
              </View>
            ) : null}

            <AnimatedPressable
              style={[styles.modalAddBtn, isAddDisabled && { opacity: 0.5 }]}
              onPress={handleAddBill}
              disabled={isAddDisabled}
            >
              <Text style={styles.modalAddBtnText}>{addingBill ? 'Adding...' : 'Add bill'}</Text>
            </AnimatedPressable>

            <AnimatedPressable
              style={styles.modalCancelBtn}
              onPress={() => {
                console.log('[Bills] Tapped: Cancel add bill');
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
    marginBottom: 12,
  },
  totalBadge: {
    alignSelf: 'flex-start',
    backgroundColor: COLORS.surface,
    borderRadius: 99,
    paddingHorizontal: 14,
    paddingVertical: 6,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  totalText: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  errorCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: 24,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
    marginTop: 20,
    marginBottom: 16,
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
  emptyState: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: 32,
    alignItems: 'center',
    marginBottom: 20,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  emptyIcon: {
    fontSize: 32,
    marginBottom: 12,
  },
  emptyTitle: {
    fontSize: 17,
    fontWeight: '600',
    color: COLORS.text,
    marginBottom: 4,
    textAlign: 'center',
  },
  emptySubtitle: {
    fontSize: 15,
    color: COLORS.textSecondary,
    textAlign: 'center',
  },
  billsList: {
    gap: 10,
    marginBottom: 20,
  },
  billCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  billTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 8,
  },
  billInfo: {
    flex: 1,
  },
  billName: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.text,
    marginBottom: 2,
  },
  billAmount: {
    fontSize: 15,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  deleteBtn: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  billBottom: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  billDue: {
    fontSize: 13,
    color: COLORS.textSecondary,
  },
  billBadges: {
    flexDirection: 'row',
    gap: 6,
  },
  autoBadge: {
    backgroundColor: COLORS.plus,
    borderRadius: 99,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  autoBadgeText: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.plusText,
  },
  paidBadge: {
    backgroundColor: COLORS.success,
    borderRadius: 99,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  paidBadgeText: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.successText,
  },
  togglePaidBtn: {
    backgroundColor: COLORS.surfaceSecondary,
    borderRadius: 8,
    paddingVertical: 8,
    alignItems: 'center',
  },
  togglePaidBtnActive: {
    backgroundColor: COLORS.primaryMuted,
  },
  togglePaidText: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  togglePaidTextActive: {
    color: COLORS.primary,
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
  modalErrorBox: {
    backgroundColor: COLORS.surface,
    borderRadius: 10,
    padding: 12,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  modalErrorText: {
    fontSize: 14,
    color: COLORS.textSecondary,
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
  // Bill suggestions banner
  suggestionBanner: {
    backgroundColor: '#EDE9FE',
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
  },
  suggestionHeader: {
    marginBottom: 12,
  },
  suggestionTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  suggestionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#6D28D9',
  },
  suggestionSubtitle: {
    fontSize: 14,
    color: 'rgba(109, 40, 217, 0.7)',
  },
  suggestionCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 14,
    marginTop: 8,
  },
  suggestionCardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  suggestionMerchant: {
    fontSize: 15,
    fontWeight: '700',
    color: '#1A1A1A',
    flex: 1,
  },
  suggestionAmount: {
    fontSize: 15,
    fontWeight: '700',
    color: '#1A1A1A',
  },
  suggestionMeta: {
    fontSize: 13,
    color: COLORS.textSecondary,
    marginBottom: 12,
  },
  suggestionBtns: {
    flexDirection: 'row',
    gap: 10,
  },
  suggestionConfirmBtn: {
    flex: 1,
    backgroundColor: '#6D28D9',
    borderRadius: 8,
    paddingVertical: 10,
    alignItems: 'center',
  },
  suggestionConfirmText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  suggestionSkipBtn: {
    flex: 1,
    borderWidth: 1,
    borderColor: '#6D28D9',
    borderRadius: 8,
    paddingVertical: 10,
    alignItems: 'center',
  },
  suggestionSkipText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#6D28D9',
  },
});
