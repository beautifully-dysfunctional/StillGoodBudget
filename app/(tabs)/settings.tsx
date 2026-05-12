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
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect, useRouter } from 'expo-router';
import DateTimePicker from '@react-native-community/datetimepicker';
import { COLORS } from '@/constants/Colors';
import { AnimatedPressable } from '@/components/AnimatedPressable';
import {
  getProfile,
  updateProfile,
  listIncomeSources,
  updateIncomeSource,
  getBudget,
  updateBudget,
} from '@/utils/api';
import { useAuth } from '@/contexts/AuthContext';
import type { UserProfile, IncomeSource, Budget } from '@/types';

export default function SettingsScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user, signOut } = useAuth();

  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [incomeSource, setIncomeSource] = useState<IncomeSource | null>(null);
  const [budget, setBudget] = useState<Budget | null>(null);
  const [loading, setLoading] = useState(true);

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
    console.log('[Settings] Loading profile, income, budget');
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

  const handleSignOut = () => {
    console.log('[Settings] Tapped: Sign out');
    signOut();
  };

  const timeLabel = notifTime.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true });
  const isPlus = profile?.is_plus ?? false;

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

      {/* Plus */}
      <Text style={styles.sectionTitle}>Still Good Plus</Text>
      {isPlus ? (
        <View style={[styles.card, styles.plusCard]}>
          <Text style={styles.plusBadge}>Still Good Plus ✨</Text>
          <Text style={styles.plusActiveText}>You have access to all Plus features.</Text>
          <AnimatedPressable
            style={styles.manageSubBtn}
            onPress={() => {
              console.log('[Settings] Tapped: Manage subscription');
              router.push('/paywall');
            }}
          >
            <Text style={styles.manageSubText}>Manage subscription</Text>
          </AnimatedPressable>
        </View>
      ) : (
        <View style={[styles.card, styles.upgradeCard]}>
          <Text style={styles.upgradeTitle}>Upgrade to Still Good Plus</Text>
          <View style={styles.featureList}>
            {[
              { icon: '🔗', text: 'Plaid bank sync — auto-import transactions' },
              { icon: '📊', text: 'Savings history across every cycle' },
              { icon: '🤖', text: 'Auto-detected bills from your bank' },
              { icon: '💚', text: 'Priority support from the Still Good team' },
            ].map((f) => (
              <View key={f.text} style={styles.featureRow}>
                <Text style={styles.featureIcon}>{f.icon}</Text>
                <Text style={styles.featureText}>{f.text}</Text>
              </View>
            ))}
          </View>
          <AnimatedPressable
            style={styles.upgradeBtn}
            onPress={() => {
              console.log('[Settings] Tapped: Upgrade to Plus');
              router.push('/paywall');
            }}
          >
            <Text style={styles.upgradeBtnText}>Upgrade — $3.99/month</Text>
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
  plusCard: {
    borderColor: COLORS.primary,
    borderWidth: 1.5,
  },
  plusBadge: {
    fontSize: 17,
    fontWeight: '700',
    color: COLORS.primary,
    marginBottom: 6,
  },
  plusActiveText: {
    fontSize: 14,
    color: COLORS.textSecondary,
    marginBottom: 12,
    lineHeight: 20,
  },
  manageSubBtn: {
    paddingVertical: 8,
  },
  manageSubText: {
    fontSize: 14,
    color: COLORS.primary,
    fontWeight: '600',
  },
  upgradeCard: {
    backgroundColor: COLORS.plus,
    borderColor: 'transparent',
  },
  upgradeTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: COLORS.plusText,
    marginBottom: 16,
  },
  featureList: {
    gap: 10,
    marginBottom: 20,
  },
  featureRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  featureIcon: {
    fontSize: 16,
    marginTop: 1,
  },
  featureText: {
    fontSize: 14,
    color: COLORS.plusText,
    flex: 1,
    lineHeight: 20,
  },
  upgradeBtn: {
    backgroundColor: COLORS.plusText,
    borderRadius: 10,
    paddingVertical: 14,
    alignItems: 'center',
  },
  upgradeBtnText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#FFFFFF',
  },
});
