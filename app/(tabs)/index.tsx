import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  Modal,
  Animated,
  RefreshControl,
  Platform,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect } from 'expo-router';
import { Plus } from 'lucide-react-native';
import { COLORS } from '@/constants/Colors';
import { AnimatedPressable } from '@/components/AnimatedPressable';
import { HomeScreenSkeleton } from '@/components/SkeletonLoader';
import {
  getHomeData,
  updateBill,
  createExpense,
  recalculateCycle,
  updatePaycheckCycle,
  checkCycleReset,
  registerPushToken,
  triggerPlaidSync,
} from '@/utils/api';
import type { HomeData, Bill } from '@/types';

function formatMoney(amount: number): string {
  return '$' + Math.max(0, amount).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function formatSafeToSpend(amount: number): string {
  return '$' + Math.max(0, Math.floor(amount)).toLocaleString('en-US');
}

function haptic(type: 'light' | 'medium') {
  if (Platform.OS === 'web') return;
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const Haptics = require('expo-haptics');
  if (type === 'light') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  if (type === 'medium') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
}

function getStatusInfo(current: number, start: number): { text: string; color: string } {
  if (start === 0) return { text: 'You\'re good 👍', color: COLORS.text };
  const pct = current / start;
  if (current <= 0) return { text: 'Pause spending today 🛑', color: COLORS.warningText };
  if (pct < 0.15) return { text: 'Take it easy today 🙏', color: COLORS.warningText };
  if (pct < 0.30) return { text: 'Getting close 👀', color: COLORS.warningText };
  return { text: 'You\'re good 👍', color: COLORS.text };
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

// suppress unused warning — timeAgo used in future expansions
void timeAgo;

export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  const [data, setData] = useState<HomeData | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  // Spend modal
  const [showSpendModal, setShowSpendModal] = useState(false);
  const [spendAmount, setSpendAmount] = useState('');
  const [spendNote, setSpendNote] = useState('');
  const [savingExpense, setSavingExpense] = useState(false);

  // Pocket modal
  const [showPocketModal, setShowPocketModal] = useState(false);
  const [pocketAmount, setPocketAmount] = useState('');
  const [savingPocket, setSavingPocket] = useState(false);

  const fadeAnim = useRef(new Animated.Value(0)).current;
  const [showPaydayBanner, setShowPaydayBanner] = useState(false);
  const bannerAnim = useRef(new Animated.Value(1)).current;
  const [syncError, setSyncError] = useState(false);

  // On mount: check cycle reset + refresh push token
  useEffect(() => {
    const runOnMount = async () => {
      // Check cycle reset silently
      try {
        console.log('[Home] Checking cycle reset');
        const result = await checkCycleReset();
        console.log('[Home] Cycle reset result:', result);
        if (result.reset) {
          console.log('[Home] New payday detected — showing banner');
          haptic('medium');
          bannerAnim.setValue(1);
          setShowPaydayBanner(true);
          setTimeout(() => {
            Animated.timing(bannerAnim, {
              toValue: 0,
              duration: 500,
              useNativeDriver: true,
            }).start(() => {
              setShowPaydayBanner(false);
            });
          }, 3000);
        }
      } catch (e) {
        console.log('[Home] Cycle reset check skipped:', e);
      }

      // Refresh push token silently
      if (Platform.OS !== 'web') {
        try {
          // eslint-disable-next-line @typescript-eslint/no-require-imports
          const Notifications = require('expo-notifications');
          const { status } = await Notifications.getPermissionsAsync();
          if (status === 'granted') {
            const tokenData = await Notifications.getExpoPushTokenAsync();
            if (tokenData.data) {
              console.log('[Home] Refreshing push token');
              await registerPushToken(tokenData.data);
            }
          }
        } catch (e) {
          console.log('[Home] Push token refresh skipped:', e);
        }
      }
    };

    runOnMount();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const loadData = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    setError('');
    console.log('[Home] Fetching home data');
    try {
      const homeData = await getHomeData();
      setData(homeData);
      Animated.timing(fadeAnim, { toValue: 1, duration: 300, useNativeDriver: true }).start();

      // Fire-and-forget Plaid sync for Plus users only
      if (homeData.profile.is_plus) {
        console.log('[Home] Plus user — triggering background Plaid sync');
        triggerPlaidSync()
          .then((result) => console.log('[Home] Plaid sync complete:', result))
          .catch(() => {
            console.log('[Home] Plaid sync failed — showing sync error card');
            setSyncError(true);
            setTimeout(() => setSyncError(false), 10000);
          });
      }
    } catch (err) {
      console.error('[Home] Failed to load home data:', err);
      setError('Couldn\'t load your info. Pull down to try again.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData])
  );

  const handleRefresh = () => {
    console.log('[Home] Pull to refresh');
    setRefreshing(true);
    loadData(true);
  };

  const handleMarkPaid = async (bill: Bill) => {
    console.log('[Home] Tapped: Mark bill paid:', bill.name);
    try {
      await updateBill(bill.id, { is_paid: true });
      loadData(true);
    } catch (err) {
      console.error('[Home] Failed to mark bill paid:', err);
    }
  };

  const handleSaveExpense = async () => {
    if (!spendAmount.trim() || !data?.current_cycle) return;
    console.log('[Home] Tapped: Save expense — amount:', spendAmount);
    setSavingExpense(true);
    try {
      await createExpense({
        amount: parseFloat(spendAmount),
        note: spendNote.trim() || null,
        paycheck_cycle_id: data.current_cycle.id,
      });
      await recalculateCycle(data.current_cycle.id);
      console.log('[Home] Expense saved and cycle recalculated');
      haptic('light');
      setShowSpendModal(false);
      setSpendAmount('');
      setSpendNote('');
      loadData(true);
    } catch (err) {
      console.error('[Home] Failed to save expense:', err);
    } finally {
      setSavingExpense(false);
    }
  };

  const handleAddToPocket = async () => {
    if (!pocketAmount.trim() || !data?.current_cycle) return;
    const amount = parseFloat(pocketAmount);
    console.log('[Home] Tapped: Add to pocket — amount:', amount);
    setSavingPocket(true);
    try {
      const cycle = data.current_cycle;
      const newPocket = Number(cycle.pocket_amount) + amount;
      await updatePaycheckCycle(cycle.id, { pocket_amount: newPocket });
      await recalculateCycle(cycle.id);
      console.log('[Home] Pocket updated');
      haptic('light');
      setShowPocketModal(false);
      setPocketAmount('');
      loadData(true);
    } catch (err) {
      console.error('[Home] Failed to add to pocket:', err);
    } finally {
      setSavingPocket(false);
    }
  };

  const handleTakeFromPocket = async () => {
    if (!data?.current_cycle) return;
    console.log('[Home] Tapped: Take from pocket');
    try {
      await updatePaycheckCycle(data.current_cycle.id, { pocket_amount: 0 });
      await recalculateCycle(data.current_cycle.id);
      haptic('light');
      loadData(true);
    } catch (err) {
      console.error('[Home] Failed to take from pocket:', err);
    }
  };

  if (loading) {
    return (
      <View style={[styles.container, { paddingTop: insets.top }]}>
        <HomeScreenSkeleton />
      </View>
    );
  }

  if (error || !data) {
    return (
      <View style={[styles.container, styles.errorContainer, { paddingTop: insets.top }]}>
        <Text style={styles.errorText}>{error || 'Couldn\'t load your info. Pull down to try again.'}</Text>
        <AnimatedPressable style={styles.retryBtn} onPress={() => loadData()}>
          <Text style={styles.retryBtnText}>Try again</Text>
        </AnimatedPressable>
      </View>
    );
  }

  const cycle = data.current_cycle;
  const safeToSpend = cycle ? Math.max(0, Math.floor(Number(cycle.safe_to_spend_current))) : 0;
  const safeStart = cycle ? Number(cycle.safe_to_spend_start) : 0;
  const pocketAmt = cycle ? Number(cycle.pocket_amount) : 0;
  const status = getStatusInfo(safeToSpend, safeStart);

  const nextPayDate = cycle
    ? new Date(cycle.end_date + 'T00:00:00').toLocaleDateString('en-US', { month: 'long', day: 'numeric' })
    : '—';

  const daysAway = cycle
    ? Math.max(0, Math.ceil((new Date(cycle.end_date + 'T00:00:00').getTime() - new Date().getTime()) / (1000 * 60 * 60 * 24)))
    : 0;

  const safeDisplay = formatSafeToSpend(safeToSpend);
  const pocketFormatted = formatMoney(pocketAmt);

  const isAddBillDisabled = !spendAmount.trim() || savingExpense;
  const isPocketDisabled = !pocketAmount.trim() || savingPocket;

  return (
    <View style={{ flex: 1, backgroundColor: COLORS.background }}>
      {/* Payday banner */}
      {showPaydayBanner && (
        <Animated.View style={[styles.paydayBanner, { opacity: bannerAnim, top: insets.top }]}>
          <Text style={styles.paydayBannerText}>New payday! Fresh start 💚</Text>
        </Animated.View>
      )}

      <Animated.ScrollView
        style={{ opacity: fadeAnim }}
        contentContainerStyle={[styles.scroll, { paddingTop: insets.top + 20, paddingBottom: 120 }]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} tintColor={COLORS.primary} />
        }
      >
        {/* Header */}
        <Text style={styles.appLabel}>STILL GOOD</Text>
        <Text style={[styles.statusLine, { color: status.color }]}>{status.text}</Text>
        <Text style={styles.subtext}>You are perfect just as you are</Text>

        {/* Safe to spend card */}
        <View style={styles.safeCard}>
          <Text style={styles.safeLabel}>Safe to spend</Text>
          <Text style={styles.safeNumber}>{safeDisplay}</Text>
          <Text style={styles.safeUntil}>Until your next payday</Text>
        </View>

        {/* Pocket card */}
        {pocketAmt === 0 ? (
          <View style={styles.pocketCardEmpty}>
            <Text style={styles.pocketEmptyText}>Put something in your pocket?</Text>
            <AnimatedPressable
              style={styles.pocketAddBtn}
              onPress={() => {
                console.log('[Home] Tapped: Add to pocket (empty state)');
                setShowPocketModal(true);
              }}
            >
              <Text style={styles.pocketAddBtnText}>+ Add to pocket</Text>
            </AnimatedPressable>
          </View>
        ) : (
          <View style={styles.pocketCardFull}>
            <Text style={styles.pocketLabel}>Your pocket 💚</Text>
            <Text style={styles.pocketAmount}>{pocketFormatted}</Text>
            <View style={styles.pocketBtns}>
              <AnimatedPressable
                style={styles.pocketActionBtn}
                accessibilityLabel="Add more to pocket"
                onPress={() => {
                  console.log('[Home] Tapped: Add more to pocket');
                  setShowPocketModal(true);
                }}
              >
                <Text style={styles.pocketActionText}>Add more</Text>
              </AnimatedPressable>
              <View style={styles.pocketBtnDivider} />
              <AnimatedPressable
                style={styles.pocketActionBtn}
                accessibilityLabel="Take money out of pocket"
                onPress={handleTakeFromPocket}
              >
                <Text style={styles.pocketActionText}>Take it out</Text>
              </AnimatedPressable>
            </View>
          </View>
        )}

        {/* Sync error card — Plus users only, auto-clears after 10s */}
        {syncError && (
          <View style={styles.syncErrorCard}>
            <View style={styles.syncErrorRow}>
              <Text style={styles.syncErrorIcon}>🔄</Text>
              <Text style={styles.syncErrorTitle}>Bank sync paused</Text>
            </View>
            <Text style={styles.syncErrorBody}>We'll try again soon. Your data is safe.</Text>
          </View>
        )}

        {/* Next payday card */}
        <View style={styles.paydayCard}>
          <Text style={styles.paydayLabel}>Next payday</Text>
          <Text style={styles.paydayDate}>{nextPayDate}</Text>
          <Text style={styles.paydayDays}>{daysAway} days away</Text>
        </View>

        {/* Upcoming bills alert */}
        {data.upcoming_bills.length > 0 && (
          <View style={styles.alertCard}>
            <Text style={styles.alertTitle}>⚠️ Coming up</Text>
            {data.upcoming_bills.map((bill) => {
              const billDate = `the ${bill.due_day}${['th','st','nd','rd'][((bill.due_day % 100) - 20) % 10] || ['th','st','nd','rd'][bill.due_day % 100] || 'th'}`;
              const billFormatted = formatMoney(Number(bill.amount));
              return (
                <View key={bill.id} style={styles.alertRow}>
                  <View style={styles.alertInfo}>
                    <Text style={styles.alertBillName}>{bill.name}</Text>
                    <Text style={styles.alertBillMeta}>
                      Due {billDate}
                    </Text>
                    <Text style={styles.alertBillMeta}>
                      {billFormatted}
                    </Text>
                  </View>
                  {bill.is_auto_pay ? (
                    <View style={styles.autoBadge}>
                      <Text style={styles.autoBadgeText}>Auto-pay</Text>
                    </View>
                  ) : (
                    <AnimatedPressable
                      style={styles.markPaidBtn}
                      accessibilityLabel={`Mark ${bill.name} as paid`}
                      onPress={() => handleMarkPaid(bill)}
                    >
                      <Text style={styles.markPaidText}>Mark paid</Text>
                    </AnimatedPressable>
                  )}
                </View>
              );
            })}
          </View>
        )}
      </Animated.ScrollView>

      {/* Floating + button */}
      <AnimatedPressable
        style={[styles.fab, { bottom: insets.bottom + 100 }]}
        onPress={() => {
          console.log('[Home] Tapped: I spent money FAB');
          setShowSpendModal(true);
        }}
        accessibilityLabel="Log a purchase"
      >
        <Plus size={28} color="#FFFFFF" />
      </AnimatedPressable>

      {/* Spend modal */}
      <Modal visible={showSpendModal} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={[styles.modalCard, { paddingBottom: insets.bottom + 24 }]}>
            <Text style={styles.modalTitle}>I spent money</Text>
            <Text style={styles.inputLabel}>Amount</Text>
            <View style={styles.spendAmountRow}>
              <Text style={styles.spendDollar}>$</Text>
              <TextInput
                style={styles.spendInput}
                value={spendAmount}
                onChangeText={setSpendAmount}
                placeholder="0"
                placeholderTextColor={COLORS.textTertiary}
                keyboardType="decimal-pad"
                autoFocus
              />
            </View>
            <Text style={styles.inputLabel}>What was it? (optional)</Text>
            <TextInput
              style={styles.noteInput}
              value={spendNote}
              onChangeText={setSpendNote}
              placeholder="e.g. groceries, gas, lunch"
              placeholderTextColor={COLORS.textTertiary}
              returnKeyType="done"
            />
            <AnimatedPressable
              style={[styles.doneBtn, isAddBillDisabled && { opacity: 0.5 }]}
              onPress={handleSaveExpense}
              disabled={isAddBillDisabled}
            >
              <Text style={styles.doneBtnText}>{savingExpense ? 'Saving...' : 'Done'}</Text>
            </AnimatedPressable>
            <AnimatedPressable
              style={styles.cancelBtn}
              onPress={() => {
                console.log('[Home] Tapped: Cancel spend modal');
                setShowSpendModal(false);
                setSpendAmount('');
                setSpendNote('');
              }}
            >
              <Text style={styles.cancelText}>Cancel</Text>
            </AnimatedPressable>
          </View>
        </View>
      </Modal>

      {/* Pocket modal */}
      <Modal visible={showPocketModal} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={[styles.modalCard, { paddingBottom: insets.bottom + 24 }]}>
            <Text style={styles.modalTitle}>Add to pocket</Text>
            <Text style={styles.modalSubtext}>This amount is protected from your safe to spend.</Text>
            <Text style={styles.inputLabel}>Amount</Text>
            <View style={styles.spendAmountRow}>
              <Text style={styles.spendDollar}>$</Text>
              <TextInput
                style={styles.spendInput}
                value={pocketAmount}
                onChangeText={setPocketAmount}
                placeholder="0"
                placeholderTextColor={COLORS.textTertiary}
                keyboardType="decimal-pad"
                autoFocus
              />
            </View>
            <AnimatedPressable
              style={[styles.doneBtn, isPocketDisabled && { opacity: 0.5 }]}
              onPress={handleAddToPocket}
              disabled={isPocketDisabled}
            >
              <Text style={styles.doneBtnText}>{savingPocket ? 'Saving...' : 'Save'}</Text>
            </AnimatedPressable>
            <AnimatedPressable
              style={styles.cancelBtn}
              onPress={() => {
                console.log('[Home] Tapped: Cancel pocket modal');
                setShowPocketModal(false);
                setPocketAmount('');
              }}
            >
              <Text style={styles.cancelText}>Cancel</Text>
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
  },
  errorContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: 32,
  },
  errorText: {
    fontSize: 15,
    color: COLORS.textSecondary,
    textAlign: 'center',
    marginBottom: 20,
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
  appLabel: {
    fontSize: 12,
    color: COLORS.textTertiary,
    letterSpacing: 2,
    textAlign: 'center',
    marginBottom: 12,
    fontWeight: '500',
  },
  statusLine: {
    fontSize: 22,
    fontWeight: '700',
    textAlign: 'center',
    marginBottom: 6,
    letterSpacing: -0.3,
  },
  subtext: {
    fontSize: 14,
    color: COLORS.textTertiary,
    textAlign: 'center',
    fontStyle: 'italic',
    marginBottom: 28,
  },
  safeCard: {
    backgroundColor: COLORS.primaryMuted,
    borderRadius: 24,
    padding: 28,
    alignItems: 'center',
    marginBottom: 12,
  },
  safeLabel: {
    fontSize: 13,
    color: COLORS.primary,
    fontWeight: '600',
    letterSpacing: 0.5,
    marginBottom: 8,
  },
  safeNumber: {
    fontSize: 52,
    fontWeight: '800',
    color: COLORS.primaryDark,
    letterSpacing: -2,
    marginBottom: 6,
  },
  safeUntil: {
    fontSize: 13,
    color: COLORS.primary,
    fontWeight: '500',
  },
  pocketCardEmpty: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: 20,
    alignItems: 'center',
    marginBottom: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  pocketEmptyText: {
    fontSize: 15,
    color: COLORS.textSecondary,
    marginBottom: 12,
  },
  pocketAddBtn: {
    borderWidth: 1.5,
    borderColor: COLORS.primary,
    borderRadius: 10,
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  pocketAddBtnText: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.primary,
  },
  pocketCardFull: {
    backgroundColor: COLORS.primaryMuted,
    borderRadius: 16,
    padding: 20,
    marginBottom: 12,
  },
  pocketLabel: {
    fontSize: 13,
    color: COLORS.primary,
    fontWeight: '600',
    marginBottom: 4,
  },
  pocketAmount: {
    fontSize: 22,
    fontWeight: '700',
    color: COLORS.primaryDark,
    marginBottom: 16,
  },
  pocketBtns: {
    flexDirection: 'row',
    backgroundColor: 'rgba(255,255,255,0.5)',
    borderRadius: 10,
    overflow: 'hidden',
  },
  pocketActionBtn: {
    flex: 1,
    paddingVertical: 10,
    alignItems: 'center',
  },
  pocketBtnDivider: {
    width: 1,
    backgroundColor: 'rgba(0,0,0,0.08)',
  },
  pocketActionText: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.primaryDark,
  },
  paydayCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: 20,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  paydayLabel: {
    fontSize: 13,
    color: COLORS.textSecondary,
    marginBottom: 4,
  },
  paydayDate: {
    fontSize: 20,
    fontWeight: '700',
    color: COLORS.text,
    marginBottom: 2,
  },
  paydayDays: {
    fontSize: 14,
    color: COLORS.textSecondary,
  },
  alertCard: {
    backgroundColor: COLORS.warning,
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
  },
  alertTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.warningText,
    marginBottom: 12,
  },
  alertRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
  },
  alertInfo: {
    flex: 1,
  },
  alertBillName: {
    fontSize: 15,
    fontWeight: '600',
    color: COLORS.warningText,
  },
  alertBillMeta: {
    fontSize: 13,
    color: COLORS.warningText,
    opacity: 0.8,
    marginTop: 2,
  },
  autoBadge: {
    backgroundColor: COLORS.plus,
    borderRadius: 99,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  autoBadgeText: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.plusText,
  },
  markPaidBtn: {
    backgroundColor: 'rgba(255,255,255,0.6)',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  markPaidText: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.warningText,
  },
  fab: {
    position: 'absolute',
    right: 24,
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: COLORS.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 12,
    elevation: 8,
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
    marginBottom: 8,
  },
  modalSubtext: {
    fontSize: 14,
    color: COLORS.textSecondary,
    marginBottom: 16,
    lineHeight: 20,
  },
  inputLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.text,
    marginBottom: 6,
  },
  spendAmountRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  spendDollar: {
    fontSize: 36,
    fontWeight: '700',
    color: COLORS.textSecondary,
    marginRight: 4,
  },
  spendInput: {
    flex: 1,
    fontSize: 48,
    fontWeight: '800',
    color: COLORS.text,
    letterSpacing: -1,
  },
  noteInput: {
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
  doneBtn: {
    backgroundColor: COLORS.primary,
    borderRadius: 12,
    paddingVertical: 16,
    alignItems: 'center',
    marginBottom: 12,
  },
  doneBtnText: {
    fontSize: 17,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  cancelBtn: {
    paddingVertical: 10,
    alignItems: 'center',
  },
  cancelText: {
    fontSize: 16,
    color: COLORS.textSecondary,
  },
  paydayBanner: {
    position: 'absolute',
    left: 0,
    right: 0,
    zIndex: 10,
    backgroundColor: '#D1FAE5',
    paddingVertical: 16,
    paddingHorizontal: 20,
    alignItems: 'center',
  },
  paydayBannerText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#065F46',
    textAlign: 'center',
  },
  syncErrorCard: {
    backgroundColor: '#FEF3C7',
    borderRadius: 16,
    paddingVertical: 16,
    paddingHorizontal: 20,
    marginBottom: 16,
  },
  syncErrorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 6,
  },
  syncErrorIcon: {
    fontSize: 16,
  },
  syncErrorTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#92400E',
  },
  syncErrorBody: {
    fontSize: 14,
    color: '#92400E',
    lineHeight: 22,
  },
});
