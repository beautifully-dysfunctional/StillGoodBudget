import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Switch,
  Platform,
  Modal,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import DateTimePicker from '@react-native-community/datetimepicker';
import { COLORS } from '@/constants/Colors';
import { AnimatedPressable } from '@/components/AnimatedPressable';
import { updateProfile } from '@/utils/api';

interface NotifToggle {
  key: string;
  label: string;
  note?: string;
  value: boolean;
}

export default function OnboardingStep5() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const [reminderTime, setReminderTime] = useState(new Date(new Date().setHours(9, 0, 0, 0)));
  const [showTimePicker, setShowTimePicker] = useState(false);
  const [permissionDenied, setPermissionDenied] = useState(false);
  const [saving, setSaving] = useState(false);

  const [toggles, setToggles] = useState<NotifToggle[]>([
    { key: 'daily', label: 'Daily safe to spend reminder', note: '(this is the heart of Still Good)', value: true },
    { key: 'bill_warning', label: 'Bill due warnings', note: '3 days before a bill is due', value: true },
    { key: 'low_balance', label: 'Low balance heads up', value: true },
    { key: 'payday', label: 'Payday celebration 🎉', value: true },
    { key: 'end_cycle', label: 'End of cycle — you made it! 🙌', value: true },
  ]);

  const timeLabel = reminderTime.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true });

  const setToggle = (key: string, value: boolean) => {
    console.log(`[Onboarding Step5] Toggle ${key}: ${value}`);
    setToggles((prev) => prev.map((t) => (t.key === key ? { ...t, value } : t)));
  };

  const handleTurnOn = async () => {
    console.log('[Onboarding Step5] Tapped: Turn on reminders');
    setSaving(true);
    try {
      let pushToken: string | null = null;

      if (Platform.OS !== 'web') {
        // eslint-disable-next-line @typescript-eslint/no-require-imports
        const Notifications = require('expo-notifications');
        const { status } = await Notifications.requestPermissionsAsync();
        console.log('[Onboarding Step5] Notification permission status:', status);

        if (status === 'granted') {
          const tokenData = await Notifications.getExpoPushTokenAsync();
          pushToken = tokenData.data;
          console.log('[Onboarding Step5] Push token obtained:', pushToken);
        } else {
          console.log('[Onboarding Step5] Notification permission denied');
          setPermissionDenied(true);
        }
      }

      const hours = reminderTime.getHours().toString().padStart(2, '0');
      const minutes = reminderTime.getMinutes().toString().padStart(2, '0');
      const notificationTime = `${hours}:${minutes}`;

      await updateProfile({
        notification_time: notificationTime,
        ...(pushToken ? { expo_push_token: pushToken } : {}),
      });
      console.log('[Onboarding Step5] Profile updated with notification settings');

      router.push('/onboarding/step6');
    } catch (err) {
      console.error('[Onboarding Step5] Failed to save notification settings:', err);
      router.push('/onboarding/step6');
    } finally {
      setSaving(false);
    }
  };

  const handleSkip = () => {
    console.log('[Onboarding Step5] Tapped: Skip notifications');
    router.push('/onboarding/step6');
  };

  return (
    <View style={{ flex: 1, backgroundColor: COLORS.background }}>
      <ScrollView
        contentContainerStyle={[styles.scroll, { paddingTop: insets.top + 24, paddingBottom: insets.bottom + 140 }]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.stepBadge}>
          <Text style={styles.stepText}>Step 4 of 5</Text>
        </View>

        <Text style={styles.heading}>Stay in the loop</Text>
        <Text style={styles.subtext}>
          A quick daily reminder keeps Still Good working for you even on days you forget to check.
        </Text>

        {/* Fake notification preview */}
        <View style={styles.notifPreview}>
          <View style={styles.notifHeader}>
            <View style={styles.notifIcon}>
              <Text style={styles.notifIconText}>💚</Text>
            </View>
            <View style={styles.notifMeta}>
              <Text style={styles.notifApp}>Still Good 💚</Text>
              <Text style={styles.notifTime}>now</Text>
            </View>
          </View>
          <Text style={styles.notifBody}>Safe to spend: $195 · Next payday in 14 days</Text>
        </View>

        {/* Time picker */}
        <Text style={styles.sectionLabel}>When should we remind you?</Text>
        <AnimatedPressable
          style={styles.timeBtn}
          onPress={() => {
            console.log('[Onboarding Step5] Tapped: Open time picker');
            setShowTimePicker(true);
          }}
        >
          <Text style={styles.timeBtnText}>{timeLabel}</Text>
        </AnimatedPressable>

        {Platform.OS === 'ios' && showTimePicker && (
          <Modal transparent animationType="slide">
            <View style={styles.dateModalOverlay}>
              <View style={[styles.dateModalCard, { paddingBottom: insets.bottom + 16 }]}>
                <View style={styles.dateModalHeader}>
                  <Text style={styles.dateModalTitle}>Reminder time</Text>
                  <AnimatedPressable
                    onPress={() => setShowTimePicker(false)}
                    style={styles.dateModalDone}
                  >
                    <Text style={styles.dateModalDoneText}>Done</Text>
                  </AnimatedPressable>
                </View>
                <DateTimePicker
                  value={reminderTime}
                  mode="time"
                  display="spinner"
                  onChange={(_, date) => {
                    if (date) {
                      console.log('[Onboarding Step5] Time selected:', date.toISOString());
                      setReminderTime(date);
                    }
                  }}
                />
              </View>
            </View>
          </Modal>
        )}

        {Platform.OS === 'android' && showTimePicker && (
          <DateTimePicker
            value={reminderTime}
            mode="time"
            display="default"
            onChange={(_, date) => {
              setShowTimePicker(false);
              if (date) {
                console.log('[Onboarding Step5] Time selected:', date.toISOString());
                setReminderTime(date);
              }
            }}
          />
        )}

        {/* Toggles */}
        <Text style={styles.sectionLabel}>What to notify you about</Text>
        <View style={styles.toggleList}>
          {toggles.map((toggle) => (
            <View key={toggle.key} style={styles.toggleRow}>
              <View style={styles.toggleInfo}>
                <Text style={styles.toggleLabel}>{toggle.label}</Text>
                {toggle.note && <Text style={styles.toggleNote}>{toggle.note}</Text>}
              </View>
              <Switch
                value={toggle.value}
                onValueChange={(v) => setToggle(toggle.key, v)}
                trackColor={{ false: COLORS.surfaceSecondary, true: COLORS.primary }}
                thumbColor="#FFFFFF"
              />
            </View>
          ))}
        </View>

        {permissionDenied && (
          <View style={styles.deniedBox}>
            <Text style={styles.deniedText}>
              No worries — you can turn these on in Settings anytime.
            </Text>
          </View>
        )}
      </ScrollView>

      <View style={[styles.bottomBar, { paddingBottom: insets.bottom + 16 }]}>
        <AnimatedPressable
          style={[styles.turnOnBtn, saving && { opacity: 0.7 }]}
          onPress={handleTurnOn}
          disabled={saving}
        >
          <Text style={styles.turnOnBtnText}>{saving ? 'Saving...' : 'Turn on reminders 🔔'}</Text>
        </AnimatedPressable>
        <AnimatedPressable style={styles.skipBtn} onPress={handleSkip}>
          <Text style={styles.skipText}>Skip for now</Text>
        </AnimatedPressable>
      </View>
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
    lineHeight: 24,
  },
  notifPreview: {
    backgroundColor: COLORS.background,
    borderRadius: 16,
    padding: 16,
    marginBottom: 28,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 4,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  notifHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  notifIcon: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: COLORS.primaryMuted,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  notifIconText: {
    fontSize: 16,
  },
  notifMeta: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  notifApp: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.text,
  },
  notifTime: {
    fontSize: 12,
    color: COLORS.textTertiary,
  },
  notifBody: {
    fontSize: 14,
    color: COLORS.textSecondary,
    lineHeight: 20,
  },
  sectionLabel: {
    fontSize: 15,
    fontWeight: '600',
    color: COLORS.text,
    marginBottom: 12,
  },
  timeBtn: {
    backgroundColor: COLORS.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 16,
    paddingVertical: 16,
    marginBottom: 28,
  },
  timeBtnText: {
    fontSize: 18,
    fontWeight: '600',
    color: COLORS.primary,
  },
  toggleList: {
    gap: 0,
    marginBottom: 20,
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.divider,
  },
  toggleInfo: {
    flex: 1,
    marginRight: 16,
  },
  toggleLabel: {
    fontSize: 15,
    fontWeight: '500',
    color: COLORS.text,
  },
  toggleNote: {
    fontSize: 13,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  deniedBox: {
    backgroundColor: COLORS.surface,
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
  },
  deniedText: {
    fontSize: 14,
    color: COLORS.textSecondary,
    lineHeight: 20,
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
  turnOnBtn: {
    backgroundColor: COLORS.primary,
    borderRadius: 12,
    paddingVertical: 16,
    alignItems: 'center',
    width: '100%',
    marginBottom: 8,
  },
  turnOnBtnText: {
    fontSize: 17,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  skipBtn: {
    paddingVertical: 10,
  },
  skipText: {
    fontSize: 14,
    color: COLORS.textSecondary,
  },
});
