import React, { useState, useCallback, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  Switch,
  Modal,
  Platform,
  Alert,
  Linking,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect, useRouter } from 'expo-router';
import DateTimePicker from '@react-native-community/datetimepicker';
import { COLORS } from '@/constants/Colors';
import { AnimatedPressable, PlusBadge } from '@/components/AnimatedPressable';
import {
  getProfile,
  updateProfile,
  listIncomeSources,
  updateIncomeSource,
  getBudget,
  updateBudget,
  getPlaidStatus,
  exchangePlaidToken,
  triggerPlaidSync,
  disconnectPlaid,
} from '@/utils/api';
import { useAuth } from '@/contexts/AuthContext';
import { useSubscription } from '@/contexts/SubscriptionContext';
import type { UserProfile, IncomeSource, Budget, PlaidStatus } from '@/types';

export default function SettingsScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user, signOut } = useAuth();
  const { isPlus: isRCPlus } = useSubscription();

  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [incomeSource, setIncomeSource] = useState<IncomeSource | null>(null);
  const [budget, setBudget] = useState<Budget | null>(null);
  const [loading, setLoading] = useState(true);

  // Plaid state
  const [plaidStatus, setPlaidStatus] = useState<PlaidStatus | null>(null);
  const [showPlaidModal, setShowPlaidModal] = useState(false);
  const [connectingPlaid, setConnectingPlaid] = useState(false);
  const [syncingPlaid, setSyncingPlaid] = useState(false);

  // Paycheck edit state
  const [incomeAmount, setIncomeAmount] = useState('');
  const [savingIncome, setSavingIncome] = useState(false);

  // Budget edit state
  const [food, setFood] = useState('');
  const [gas, setGas] = useState('');
  const [buffer, setBuffer] = useState('');
  const [savings, setSavings] = useState('');
  const [savingBudget, setSavingBudget] = useState(false);

  // Notification state
  const [notifTime, setNotifTime] = useState(new Date(new Date().setHours(9, 0, 0, 0)));
  const [showTimePicker, setShowTimePicker] = useState(false);
  const [savingNotif, setSavingNotif] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    console.log('[Settings] Loading profile, income, budget, plaid status');
    try {
      const [prof, sources, bud] = await Promise.all([
        getProfile(),
        listIncomeSources(),
        getBudget(),
      ]);
      setProfile(prof);
      setBudget(bud);
      setFood(String(bud.food_budget));
      setGas(String(bud.gas_budget));
      setBuffer(String(bud.spending_buffer));
      setSavings(String(bud.savings_goal));

      if (sources.length > 0) {
        setIncomeSource(sources[0]);
        setIncomeAmount(String(sources[0].amount));
      }

      if (prof.notification_time) {
        const [h, m] = prof.notification_time.split(':').map(Number);
        const d = new Date();
        d.setHours(h, m, 0, 0);
        setNotifTime(d);
      }

      // Load Plaid status for Plus users
      if (prof.is_plus) {
        try {
          const status = await getPlaidStatus();
          console.log('[Settings] Plaid status loaded:', status);
          setPlaidStatus(status);
        } catch (e) {
          console.log('[Settings] Plaid status load skipped:', e);
        }
      }
    } catch (err) {
      console.error('[Settings] Failed to load data:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(useCallback(() => { loadData(); }, [loadData]));

  const handleSaveIncome = async () => {
    if (!incomeSource || !incomeAmount.trim()) return;
    console.log('[Settings] Tapped: Save income amount:', incomeAmount);
    setSavingIncome(true);
    try {
      const updated = await updateIncomeSource(incomeSource.id, {
        amount: parseFloat(incomeAmount),
      });
      setIncomeSource(updated);
      console.log('[Settings] Income source updated');
    } catch (err) {
      console.error('[Settings] Failed to save income:', err);
    } finally {
      setSavingIncome(false);
    }
  };

  const handleSaveBudget = async () => {
    console.log('[Settings] Tapped: Save budget');
    setSavingBudget(true);
    try {
      const updated = await updateBudget({
        food_budget: parseFloat(food) || 0,
        gas_budget: parseFloat(gas) || 0,
        spending_buffer: parseFloat(buffer) || 0,
        savings_goal: parseFloat(savings) || 0,
      });
      setBudget(updated);
      console.log('[Settings] Budget updated');
    } catch (err) {
      console.error('[Settings] Failed to save budget:', err);
    } finally {
      setSavingBudget(false);
    }
  };

  const handleSaveNotifTime = async () => {
    console.log('[Settings] Tapped: Save notification time');
    setSavingNotif(true);
    try {
      const h = notifTime.getHours().toString().padStart(2, '0');
      const m = notifTime.getMinutes().toString().padStart(2, '0');
      await updateProfile({ notification_time: `${h}:${m}` });
      setShowTimePicker(false);
      console.log('[Settings] Notification time saved:', `${h}:${m}`);
    } catch (err) {
      console.error('[Settings] Failed to save notification time:', err);
    } finally {
      setSavingNotif(false);
    }
  };

  const handleConnectPlaid = async () => {
    // TODO: Replace with real Plaid Link SDK when PLAID_CLIENT_ID is configured
    console.log('[Settings] Tapped: Connect Demo Bank');
    setConnectingPlaid(true);
    try {
      const result = await exchangePlaidToken({ public_token: 'demo_public_token', institution_name: 'Demo Bank' });
      console.log('[Settings] Plaid token exchanged:', result);
      setShowPlaidModal(false);
      const status = await getPlaidStatus();
      setPlaidStatus(status);
    } catch (err) {
      console.error('[Settings] Failed to connect Plaid:', err);
    } finally {
      setConnectingPlaid(false);
    }
  };

  const handleSyncNow = async () => {
    console.log('[Settings] Tapped: Sync now');
    setSyncingPlaid(true);
    try {
      const result = await triggerPlaidSync();
      console.log('[Settings] Plaid sync complete:', result);
      const status = await getPlaidStatus();
      setPlaidStatus(status);
    } catch (err) {
      console.error('[Settings] Plaid sync failed:', err);
    } finally {
      setSyncingPlaid(false);
    }
  };

  const handleDisconnectPlaid = () => {
    const bankName = plaidStatus?.institution_name || 'your bank';
    console.log('[Settings] Tapped: Disconnect Plaid —', bankName);
    Alert.alert(
      `Disconnect ${bankName}?`,
      'Your transaction history will be removed.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Disconnect',
          style: 'destructive',
          onPress: async () => {
            console.log('[Settings] Confirmed: Disconnect Plaid');
            try {
              await disconnectPlaid();
              const status = await getPlaidStatus();
              setPlaidStatus(status);
            } catch (err) {
              console.error('[Settings] Failed to disconnect Plaid:', err);
            }
          },
        },
      ]
    );
  };

  const handleSignOut = () => {
    console.log('[Settings] Tapped: Sign out');
    signOut();
  };

  const timeLabel = notifTime.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true });
  // Use RC context as source of truth; fall back to profile for initial render
  const isPlus = isRCPlus || (profile?.is_plus ?? false);

  const formatLastSynced = (dateStr: string | null): string => {
    if (!dateStr) return 'Never';
    const now = new Date();
    const then = new Date(dateStr);
    const diffSec = Math.floor((now.getTime() - then.getTime()) / 1000);
    if (diffSec < 60) return 'Just now';
    if (diffSec < 3600) return `${Math.floor(diffSec / 60)} minutes ago`;
    if (diffSec < 86400) return `${Math.floor(diffSec / 3600)} hours ago`;
    if (diffSec < 172800) return 'Yesterday';
    return then.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  };

  const lastSyncedLabel = formatLastSynced(plaidStatus?.last_synced ?? null);
  const institutionName = plaidStatus?.institution_name || 'Demo Bank';
  const plaidConnected = plaidStatus?.connected ?? false;

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: COLORS.background }}
      contentContainerStyle={[styles.scroll, { paddingTop: insets.top + 20, paddingBottom: 120 }]}
      showsVerticalScrollIndicator={false}
    >
      <Text style={styles.heading}>Settings</Text>

      {/* Account */}
      <Text style={styles.sectionTitle}>Account</Text>
      <View style={styles.card}>
        <View style={styles.row}>
          <Text style={styles.rowLabel}>Email</Text>
          <Text style={styles.rowValue} numberOfLines={1}>{user?.email || '—'}</Text>
        </View>
        <View style={styles.divider} />
        <AnimatedPressable onPress={handleSignOut} style={styles.signOutBtn}>
          <Text style={styles.signOutText}>Sign out</Text>
        </AnimatedPressable>
      </View>

      {/* Paycheck */}
      <Text style={styles.sectionTitle}>Paycheck</Text>
      <View style={styles.card}>
        <Text style={styles.inputLabel}>Paycheck amount</Text>
        <View style={styles.amountRow}>
          <Text style={styles.dollarSign}>$</Text>
          <TextInput
            style={styles.amountInput}
            value={incomeAmount}
            onChangeText={setIncomeAmount}
            keyboardType="decimal-pad"
            placeholder="0"
            placeholderTextColor={COLORS.textTertiary}
          />
        </View>
        <AnimatedPressable
          style={[styles.saveBtn, savingIncome && { opacity: 0.7 }]}
          onPress={handleSaveIncome}
          disabled={savingIncome}
        >
          <Text style={styles.saveBtnText}>{savingIncome ? 'Saving...' : 'Save paycheck amount'}</Text>
        </AnimatedPressable>
      </View>

      {/* Budgets */}
      <Text style={styles.sectionTitle}>Budgets</Text>
      <View style={styles.card}>
        {[
          { label: 'Food and groceries', value: food, setter: setFood },
          { label: 'Gas and travel', value: gas, setter: setGas },
          { label: 'Spending buffer', value: buffer, setter: setBuffer },
          { label: 'Savings goal', value: savings, setter: setSavings },
        ].map((field, i, arr) => (
          <View key={field.label}>
            <Text style={styles.inputLabel}>{field.label}</Text>
            <View style={styles.amountRow}>
              <Text style={styles.dollarSign}>$</Text>
              <TextInput
                style={styles.amountInput}
                value={field.value}
                onChangeText={field.setter}
                keyboardType="decimal-pad"
                placeholder="0"
                placeholderTextColor={COLORS.textTertiary}
              />
            </View>
            {i < arr.length - 1 && <View style={styles.divider} />}
          </View>
        ))}
        <AnimatedPressable
          style={[styles.saveBtn, { marginTop: 16 }, savingBudget && { opacity: 0.7 }]}
          onPress={handleSaveBudget}
          disabled={savingBudget}
        >
          <Text style={styles.saveBtnText}>{savingBudget ? 'Saving...' : 'Save budgets'}</Text>
        </AnimatedPressable>
      </View>

      {/* Notifications */}
      <Text style={styles.sectionTitle}>Notifications</Text>
      <View style={styles.card}>
        <Text style={styles.inputLabel}>Daily reminder time</Text>
        <AnimatedPressable
          style={styles.timeBtn}
          onPress={() => {
            console.log('[Settings] Tapped: Open time picker');
            setShowTimePicker(true);
          }}
        >
          <Text style={styles.timeBtnText}>{timeLabel}</Text>
        </AnimatedPressable>
      </View>

      {Platform.OS === 'ios' && showTimePicker && (
        <Modal transparent animationType="slide">
          <View style={styles.dateModalOverlay}>
            <View style={[styles.dateModalCard, { paddingBottom: insets.bottom + 16 }]}>
              <View style={styles.dateModalHeader}>
                <Text style={styles.dateModalTitle}>Reminder time</Text>
                <AnimatedPressable onPress={handleSaveNotifTime} style={styles.dateModalDone}>
                  <Text style={styles.dateModalDoneText}>{savingNotif ? 'Saving...' : 'Done'}</Text>
                </AnimatedPressable>
              </View>
              <DateTimePicker
                value={notifTime}
                mode="time"
                display="spinner"
                onChange={(_, date) => {
                  if (date) {
                    console.log('[Settings] Notification time changed:', date.toISOString());
                    setNotifTime(date);
                  }
                }}
              />
            </View>
          </View>
        </Modal>
      )}

      {Platform.OS === 'android' && showTimePicker && (
        <DateTimePicker
          value={notifTime}
          mode="time"
          display="default"
          onChange={(_, date) => {
            setShowTimePicker(false);
            if (date) {
              console.log('[Settings] Notification time changed:', date.toISOString());
              setNotifTime(date);
              handleSaveNotifTime();
            }
          }}
        />
      )}

      {/* Bank account — visible to all, gated for free users */}
      <>
        <View style={styles.sectionTitleRow}>
          <Text style={[styles.sectionTitle, { marginBottom: 0, marginTop: 0 }]}>Bank account</Text>
          <PlusBadge isPlus={isPlus} marginLeft={8} />
        </View>
        {isPlus ? (
          plaidConnected ? (
            <View style={styles.card}>
              <View style={styles.bankConnectedHeader}>
                <Text style={styles.bankCheckmark}>✓</Text>
                <Text style={styles.bankInstitutionName}>{institutionName}</Text>
              </View>
              <Text style={styles.bankLastSynced}>Last synced: {lastSyncedLabel}</Text>
              <View style={styles.bankBtnRow}>
                <AnimatedPressable
                  style={[styles.bankSyncBtn, syncingPlaid && { opacity: 0.7 }]}
                  onPress={handleSyncNow}
                  disabled={syncingPlaid}
                >
                  <Text style={styles.bankSyncBtnText}>{syncingPlaid ? 'Syncing...' : 'Sync now'}</Text>
                </AnimatedPressable>
                <AnimatedPressable
                  style={styles.bankDisconnectBtn}
                  onPress={handleDisconnectPlaid}
                >
                  <Text style={styles.bankDisconnectText}>Disconnect</Text>
                </AnimatedPressable>
              </View>
            </View>
          ) : (
            <View style={styles.card}>
              <Text style={styles.bankTitle}>Bank account</Text>
              <Text style={styles.bankBody}>Connect your bank to automatically import transactions.</Text>
              <AnimatedPressable
                style={styles.bankConnectBtn}
                onPress={() => {
                  console.log('[Settings] Tapped: Connect bank');
                  setShowPlaidModal(true);
                }}
              >
                <Text style={styles.bankConnectBtnText}>Connect bank</Text>
              </AnimatedPressable>
            </View>
          )
        ) : (
          <View style={styles.card}>
            <Text style={styles.bankTitle}>Bank account</Text>
            <Text style={styles.bankBody}>Connect your bank to automatically import transactions.</Text>
            <AnimatedPressable
              style={styles.bankConnectBtn}
              onPress={() => {
                console.log('[Settings] Tapped: Connect bank (free user → paywall)');
                router.push('/paywall');
              }}
            >
              <Text style={styles.bankConnectBtnText}>Connect bank</Text>
            </AnimatedPressable>
          </View>
        )}
      </>

      {/* Plus */}
      <Text style={styles.sectionTitle}>Still Good Plus</Text>
      {isPlus ? (
        <View style={[styles.card, styles.plusActiveCard]}>
          <Text style={styles.plusActiveTitle}>Still Good Plus ✨</Text>
          <Text style={styles.plusActiveSubtitle}>
            You're all set. Thanks for supporting Still Good.
          </Text>
          {profile?.created_at && (
            <Text style={styles.memberSince}>
              Member since {new Date(profile.created_at).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
            </Text>
          )}
          <View style={styles.divider} />
          <AnimatedPressable
            style={styles.manageSubRow}
            onPress={() => {
              console.log('[Settings] Tapped: Manage subscription');
              const url = Platform.OS === 'android'
                ? 'https://play.google.com/store/account/subscriptions'
                : 'https://apps.apple.com/account/subscriptions';
              Linking.openURL(url).catch(() => {});
            }}
          >
            <Text style={styles.manageSubText}>Manage subscription</Text>
            <Text style={styles.manageSubChevron}>›</Text>
          </AnimatedPressable>
        </View>
      ) : (
        <View style={[styles.card, styles.freeCard]}>
          <Text style={styles.freeTitle}>Still Good — Free plan</Text>
          <Text style={styles.freeSubtitle}>
            Upgrade to unlock bank sync, savings history, and auto-detected bills.
          </Text>
          <AnimatedPressable
            style={styles.upgradeBtn}
            onPress={() => {
              console.log('[Settings] Tapped: Upgrade to Plus');
              router.push('/paywall');
            }}
          >
            <Text style={styles.upgradeBtnText}>Upgrade to Plus</Text>
          </AnimatedPressable>
        </View>
      )}

      {/* About */}
      <Text style={styles.sectionTitle}>About</Text>
      <View style={styles.card}>
        <View style={styles.row}>
          <Text style={styles.rowLabel}>Version</Text>
          <Text style={styles.rowValue}>1.0.0</Text>
        </View>
        <View style={styles.divider} />
        <View style={styles.row}>
          <Text style={styles.rowLabel}>Made with care 💚</Text>
        </View>
      </View>

      {/* Plaid Link modal (simulated) */}
      {/* TODO: Replace with real Plaid Link SDK when PLAID_CLIENT_ID is configured */}
      <Modal visible={showPlaidModal} transparent animationType="slide">
        <View style={styles.dateModalOverlay}>
          <View style={[styles.plaidModalCard, { paddingBottom: insets.bottom + 24 }]}>
            <Text style={styles.plaidModalTitle}>Connect your bank</Text>
            <Text style={styles.plaidModalSubtitle}>
              This is a demo connection. Add your Plaid credentials to enable real bank sync.
            </Text>
            <AnimatedPressable
              style={[styles.plaidConnectDemoBtn, connectingPlaid && { opacity: 0.7 }]}
              onPress={handleConnectPlaid}
              disabled={connectingPlaid}
            >
              <Text style={styles.plaidConnectDemoBtnText}>
                {connectingPlaid ? 'Connecting...' : 'Connect Demo Bank'}
              </Text>
            </AnimatedPressable>
            <AnimatedPressable
              style={styles.plaidCancelLink}
              onPress={() => {
                console.log('[Settings] Tapped: Cancel Plaid modal');
                setShowPlaidModal(false);
              }}
            >
              <Text style={styles.plaidCancelLinkText}>Cancel</Text>
            </AnimatedPressable>
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: {
    paddingHorizontal: 24,
  },
  heading: {
    fontSize: 26,
    fontWeight: '700',
    color: COLORS.text,
    letterSpacing: -0.5,
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.textTertiary,
    letterSpacing: 0.5,
    textTransform: 'uppercase',
    marginBottom: 10,
    marginTop: 8,
    // When inside sectionTitleRow, margin is handled by the row
  },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: 16,
    marginBottom: 24,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
  },
  rowLabel: {
    fontSize: 15,
    color: COLORS.text,
    fontWeight: '500',
  },
  rowValue: {
    fontSize: 15,
    color: COLORS.textSecondary,
    maxWidth: '60%',
    textAlign: 'right',
  },
  divider: {
    height: 1,
    backgroundColor: COLORS.divider,
    marginVertical: 4,
  },
  signOutBtn: {
    paddingVertical: 10,
    marginTop: 4,
  },
  signOutText: {
    fontSize: 15,
    fontWeight: '600',
    color: COLORS.dangerText,
  },
  inputLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.text,
    marginBottom: 8,
    marginTop: 4,
  },
  amountRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.background,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 12,
    marginBottom: 8,
  },
  dollarSign: {
    fontSize: 18,
    fontWeight: '600',
    color: COLORS.textSecondary,
    marginRight: 4,
  },
  amountInput: {
    flex: 1,
    fontSize: 18,
    fontWeight: '600',
    color: COLORS.text,
    paddingVertical: 12,
  },
  saveBtn: {
    backgroundColor: COLORS.primary,
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
  },
  saveBtnText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  timeBtn: {
    backgroundColor: COLORS.background,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  timeBtnText: {
    fontSize: 17,
    fontWeight: '600',
    color: COLORS.primary,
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
  sectionTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
    marginTop: 8,
  },
  // Plus active card (purple)
  plusActiveCard: {
    backgroundColor: '#EDE9FE',
    borderColor: 'transparent',
  },
  plusActiveTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: '#6D28D9',
    marginBottom: 6,
  },
  plusActiveSubtitle: {
    fontSize: 14,
    color: '#6D28D9',
    opacity: 0.8,
    lineHeight: 20,
    marginBottom: 8,
  },
  memberSince: {
    fontSize: 12,
    color: '#6D28D9',
    opacity: 0.6,
    marginBottom: 12,
  },
  manageSubRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 8,
  },
  manageSubText: {
    fontSize: 15,
    color: '#6D28D9',
    fontWeight: '600',
  },
  manageSubChevron: {
    fontSize: 20,
    color: '#6D28D9',
    fontWeight: '300',
  },
  // Free plan card (gray)
  freeCard: {
    backgroundColor: '#F9FAFB',
    borderColor: COLORS.border,
  },
  freeTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: COLORS.text,
    marginBottom: 6,
  },
  freeSubtitle: {
    fontSize: 14,
    color: COLORS.textSecondary,
    lineHeight: 20,
    marginBottom: 16,
  },
  upgradeBtn: {
    backgroundColor: COLORS.primary,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
  },
  upgradeBtnText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  // Bank account section
  bankTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: COLORS.text,
    marginBottom: 8,
  },
  bankBody: {
    fontSize: 14,
    color: COLORS.textSecondary,
    lineHeight: 22,
    marginBottom: 16,
  },
  bankConnectBtn: {
    borderWidth: 1.5,
    borderColor: COLORS.primary,
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
  },
  bankConnectBtnText: {
    fontSize: 15,
    fontWeight: '600',
    color: COLORS.primary,
  },
  bankConnectedHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 6,
    gap: 8,
  },
  bankCheckmark: {
    fontSize: 18,
    fontWeight: '700',
    color: COLORS.primary,
  },
  bankInstitutionName: {
    fontSize: 17,
    fontWeight: '700',
    color: COLORS.primary,
  },
  bankLastSynced: {
    fontSize: 13,
    color: COLORS.textSecondary,
    marginBottom: 16,
  },
  bankBtnRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  bankSyncBtn: {
    borderWidth: 1.5,
    borderColor: COLORS.primary,
    borderRadius: 8,
    paddingVertical: 10,
    paddingHorizontal: 16,
  },
  bankSyncBtnText: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.primary,
  },
  bankDisconnectBtn: {
    paddingVertical: 10,
    paddingHorizontal: 8,
  },
  bankDisconnectText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#DC2626',
  },
  // Plaid modal
  plaidModalCard: {
    backgroundColor: COLORS.background,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 24,
    paddingTop: 32,
  },
  plaidModalTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: COLORS.text,
    marginBottom: 12,
  },
  plaidModalSubtitle: {
    fontSize: 14,
    color: COLORS.textSecondary,
    lineHeight: 22,
    marginBottom: 28,
  },
  plaidConnectDemoBtn: {
    backgroundColor: COLORS.primary,
    borderRadius: 12,
    paddingVertical: 16,
    alignItems: 'center',
    marginBottom: 16,
  },
  plaidConnectDemoBtnText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  plaidCancelLink: {
    paddingVertical: 10,
    alignItems: 'center',
  },
  plaidCancelLinkText: {
    fontSize: 16,
    color: COLORS.textSecondary,
  },
});
