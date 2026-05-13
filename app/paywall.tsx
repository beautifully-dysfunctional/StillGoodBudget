/**
 * Paywall Screen — Still Good Plus
 *
 * Shows monthly + annual plans side-by-side.
 * Annual is selected by default (better value).
 * On purchase: syncs is_plus to backend, shows "Welcome to Plus 💚" toast.
 * Session guard: if dismissed once this session, won't re-show automatically.
 */

import React, { useState, useRef, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Platform,
  Dimensions,
  Animated,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { PurchasesPackage } from "react-native-purchases";

import { useSubscription } from "@/contexts/SubscriptionContext";
import { updateProfile } from "@/utils/api";

// Session guard — set to true on any dismiss/back so paywall won't auto-show again this session
let paywallDismissedThisSession = false;

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get("window");

// Premium features for the paywall
const FEATURES = [
  {
    icon: "🏦",
    title: "Automatic Bank Sync",
    description: "Connect your bank via Plaid and keep your budget up to date automatically.",
  },
  {
    icon: "📅",
    title: "Auto-Budget on Payday",
    description: "Your budget resets and fills itself every time you get paid.",
  },
  {
    icon: "💰",
    title: "Savings History",
    description: "Track your savings progress across every budget cycle.",
  },
  {
    icon: "🧾",
    title: "Auto-Detected Bills",
    description: "Bills are spotted from your transactions so nothing slips through.",
  },
];

// Product IDs from RevenueCat dashboard
const ANNUAL_PRODUCT_ID = "stillgood_plus_annual";
const MONTHLY_PRODUCT_ID = "stillgood_plus_monthly";

export default function PaywallScreen() {
  const router = useRouter();

  const {
    packages,
    loading,
    isSubscribed,
    isWeb,
    purchasePackage,
    restorePurchases,
    mockWebPurchase,
    mockNativePurchase,
  } = useSubscription();

  // Find annual and monthly packages by product ID
  const annualPkg = packages.find((p) =>
    p.product?.productIdentifier === ANNUAL_PRODUCT_ID ||
    p.identifier?.includes("annual") ||
    p.identifier === "$rc_annual"
  ) || null;
  const monthlyPkg = packages.find((p) =>
    p.product?.productIdentifier === MONTHLY_PRODUCT_ID ||
    p.identifier?.includes("monthly") ||
    p.identifier === "$rc_monthly"
  ) || null;

  // Default selection = annual (better value)
  const [selectedPackage, setSelectedPackage] = useState<PurchasesPackage | null>(null);
  const [purchasing, setPurchasing] = useState(false);
  const [restoring, setRestoring] = useState(false);

  // Toast state
  const toastOpacity = useRef(new Animated.Value(0)).current;
  const [toastMessage, setToastMessage] = useState("");

  const showToast = (message: string) => {
    setToastMessage(message);
    Animated.sequence([
      Animated.timing(toastOpacity, { toValue: 1, duration: 300, useNativeDriver: true }),
      Animated.delay(2400),
      Animated.timing(toastOpacity, { toValue: 0, duration: 300, useNativeDriver: true }),
    ]).start();
  };

  // Set default selection to annual when packages load
  useEffect(() => {
    if (packages.length > 0 && !selectedPackage) {
      // Prefer annual, fall back to first package
      const preferred = annualPkg || packages[0];
      setSelectedPackage(preferred);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [packages]);

  const dismiss = () => {
    paywallDismissedThisSession = true;
    router.back();
  };

  // Handle purchase
  const handlePurchase = async () => {
    if (!selectedPackage) return;
    try {
      setPurchasing(true);
      const success = await purchasePackage(selectedPackage);
      if (success) {
        // Sync is_plus to backend
        try {
          await updateProfile({ is_plus: true });
        } catch (syncErr) {
          console.warn("[Paywall] Failed to sync is_plus:", syncErr);
        }
        paywallDismissedThisSession = true;
        showToast("Welcome to Plus 💚");
        // Brief delay so toast is visible before dismissing
        setTimeout(() => {
          router.back();
        }, 600);
      }
      // Cancelled: dismiss quietly, no popup
    } catch (error: any) {
      // Only show error for non-cancellation failures
      if (!error?.userCancelled) {
        showToast("Something went wrong. Please try again.");
      }
    } finally {
      setPurchasing(false);
    }
  };

  // Handle restore
  const handleRestore = async () => {
    try {
      setRestoring(true);
      const restored = await restorePurchases();
      if (restored) {
        try { await updateProfile({ is_plus: true }); } catch {}
        paywallDismissedThisSession = true;
        showToast("Purchases restored 💚");
        setTimeout(() => router.back(), 600);
      } else {
        showToast("No previous purchases found.");
      }
    } catch {
      showToast("Something went wrong. Please try again.");
    } finally {
      setRestoring(false);
    }
  };

  // Feature icon background colors
  const featureIconColors = [
    "rgba(255, 215, 0, 0.25)",
    "rgba(76, 217, 100, 0.25)",
    "rgba(255, 149, 0, 0.25)",
    "rgba(90, 200, 250, 0.25)",
  ];

  // Loading state
  if (loading) {
    return (
      <View style={styles.container}>
        <LinearGradient
          colors={["#2D7A55", "#4CAF82", "#7ECBA1"]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.gradientBackground}
        >
          <View style={[styles.floatingOrb, styles.orb1]} />
          <View style={[styles.floatingOrb, styles.orb2]} />
          <View style={[styles.floatingOrb, styles.orb3]} />
          <SafeAreaView edges={["top", "bottom"]} style={styles.safeArea}>
            <View style={styles.centeredContainer}>
              <ActivityIndicator size="large" color="#fff" />
              <Text style={styles.loadingText}>Loading...</Text>
            </View>
          </SafeAreaView>
        </LinearGradient>
      </View>
    );
  }

  // Already subscribed
  if (isSubscribed) {
    return (
      <View style={styles.subscribedContainer}>
        <LinearGradient
          colors={["#2D7A55", "#4CAF82", "#7ECBA1"]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.subscribedGradient}
        >
          <View style={[styles.floatingOrb, styles.orb1]} />
          <View style={[styles.floatingOrb, styles.orb2]} />
          <View style={[styles.floatingOrb, styles.orb3]} />
          <SafeAreaView edges={["top", "bottom"]} style={styles.subscribedSafeArea}>
            <TouchableOpacity style={styles.subscribedCloseButton} onPress={dismiss}>
              <Text style={styles.subscribedCloseText}>✕</Text>
            </TouchableOpacity>
            <View style={styles.subscribedContent}>
              <View style={styles.celebrationIconContainer}>
                <View style={styles.celebrationGlow} />
                <Text style={styles.celebrationIcon}>🎉</Text>
              </View>
              <View style={styles.proMemberBadge}>
                <Text style={styles.proMemberText}>PLUS MEMBER</Text>
              </View>
              <Text style={styles.subscribedTitle}>You're All Set!</Text>
              <Text style={styles.subscribedSubtitle}>
                Welcome to Still Good Plus
              </Text>
              <View style={styles.featuresCard}>
                <Text style={styles.featuresCardTitle}>Unlocked Features</Text>
                {FEATURES.slice(0, 3).map((feature, index) => (
                  <View key={index} style={styles.featureCheckRow}>
                    <View style={styles.checkCircle}>
                      <Text style={styles.checkMark}>✓</Text>
                    </View>
                    <Text style={styles.featureCheckText}>{feature.title}</Text>
                  </View>
                ))}
              </View>
              <TouchableOpacity style={styles.exploreButton} onPress={dismiss}>
                <View style={styles.exploreButtonInner}>
                  <Text style={styles.exploreButtonText}>Start Exploring</Text>
                </View>
              </TouchableOpacity>
            </View>
          </SafeAreaView>
        </LinearGradient>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <LinearGradient
        colors={["#2D7A55", "#4CAF82", "#7ECBA1"]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.gradientBackground}
      >
        <View style={[styles.floatingOrb, styles.orb1]} />
        <View style={[styles.floatingOrb, styles.orb2]} />
        <View style={[styles.floatingOrb, styles.orb3]} />

        <SafeAreaView edges={["top", "bottom"]} style={styles.safeArea}>
          {/* Close button */}
          <TouchableOpacity style={styles.closeButton} onPress={dismiss}>
            <Text style={styles.closeButtonText}>✕</Text>
          </TouchableOpacity>

          <ScrollView
            style={styles.scrollView}
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
          >
            {/* Header */}
            <View style={styles.header}>
              <View style={styles.premiumBadge}>
                <Text style={styles.premiumBadgeText}>STILL GOOD PLUS</Text>
              </View>
              <Text style={styles.title}>Still Good Plus</Text>
              <Text style={styles.subtitle}>
                Everything you need to stay on top of your money.
              </Text>
            </View>

            {/* Features List */}
            <View style={styles.featuresCard}>
              <Text style={styles.featuresCardTitle}>What's included</Text>
              {FEATURES.map((feature, index) => (
                <View key={index} style={styles.featureRow}>
                  <View style={[styles.featureIcon, { backgroundColor: featureIconColors[index % featureIconColors.length] }]}>
                    <Text style={styles.featureIconText}>{feature.icon}</Text>
                  </View>
                  <View style={styles.featureTextContainer}>
                    <Text style={styles.featureTitle}>{feature.title}</Text>
                    <Text style={styles.featureDescription}>{feature.description}</Text>
                  </View>
                </View>
              ))}
            </View>

            {/* Pricing Cards — side by side */}
            {packages.length > 0 ? (
              <View style={styles.pricingRow}>
                {/* Monthly card */}
                {monthlyPkg && (
                  <TouchableOpacity
                    style={[
                      styles.pricingCard,
                      selectedPackage?.identifier === monthlyPkg.identifier && styles.pricingCardSelected,
                    ]}
                    onPress={() => setSelectedPackage(monthlyPkg)}
                    activeOpacity={0.85}
                  >
                    {selectedPackage?.identifier === monthlyPkg.identifier && (
                      <View style={styles.pricingSelectedBar} />
                    )}
                    <Text style={styles.pricingPeriod}>Monthly</Text>
                    <Text style={styles.pricingPrice}>
                      {monthlyPkg.product.priceString || "$3.99"}
                    </Text>
                    <Text style={styles.pricingPer}>per month</Text>
                  </TouchableOpacity>
                )}

                {/* Annual card */}
                {annualPkg && (
                  <TouchableOpacity
                    style={[
                      styles.pricingCard,
                      selectedPackage?.identifier === annualPkg.identifier && styles.pricingCardSelected,
                    ]}
                    onPress={() => setSelectedPackage(annualPkg)}
                    activeOpacity={0.85}
                  >
                    {selectedPackage?.identifier === annualPkg.identifier && (
                      <View style={styles.pricingSelectedBar} />
                    )}
                    {/* Save badge */}
                    <View style={styles.saveBadge}>
                      <Text style={styles.saveBadgeText}>Save 37%</Text>
                    </View>
                    <Text style={styles.pricingPeriod}>Annual</Text>
                    <Text style={styles.pricingPrice}>
                      {annualPkg.product.priceString || "$29.99"}
                    </Text>
                    <Text style={styles.pricingPer}>per year</Text>
                  </TouchableOpacity>
                )}

                {/* Fallback: show all packages if we can't identify annual/monthly */}
                {!annualPkg && !monthlyPkg && packages.map((pkg) => (
                  <TouchableOpacity
                    key={pkg.identifier}
                    style={[
                      styles.pricingCard,
                      selectedPackage?.identifier === pkg.identifier && styles.pricingCardSelected,
                    ]}
                    onPress={() => setSelectedPackage(pkg)}
                    activeOpacity={0.85}
                  >
                    {selectedPackage?.identifier === pkg.identifier && (
                      <View style={styles.pricingSelectedBar} />
                    )}
                    <Text style={styles.pricingPeriod}>{pkg.product.title}</Text>
                    <Text style={styles.pricingPrice}>{pkg.product.priceString}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            ) : !isWeb ? (
              <View style={styles.noPackagesContainer}>
                <Text style={styles.noPackagesText}>
                  Purchases are not available in standard Expo Go.
                </Text>
                <Text style={[styles.noPackagesText, { marginTop: 8, opacity: 0.7 }]}>
                  Use a development build or production build to test purchases.
                </Text>
                {__DEV__ && (
                  <TouchableOpacity
                    style={styles.devMockButton}
                    onPress={async () => {
                      await mockNativePurchase();
                      try { await updateProfile({ is_plus: true }); } catch {}
                      paywallDismissedThisSession = true;
                      router.back();
                    }}
                  >
                    <Text style={styles.devMockButtonText}>Dev: Simulate Purchase</Text>
                  </TouchableOpacity>
                )}
              </View>
            ) : null}
          </ScrollView>

          {/* Bottom Actions */}
          <View style={styles.bottomActions}>
            <TouchableOpacity
              style={[
                styles.primaryButton,
                (!selectedPackage || purchasing) && styles.buttonDisabled,
              ]}
              onPress={isWeb ? async () => {
                if (!selectedPackage) return;
                mockWebPurchase();
                try { await updateProfile({ is_plus: true }); } catch {}
                paywallDismissedThisSession = true;
                showToast("Welcome to Plus 💚");
                setTimeout(() => router.back(), 600);
              } : handlePurchase}
              disabled={!selectedPackage || purchasing}
            >
              {purchasing ? (
                <ActivityIndicator color="#4CAF82" />
              ) : (
                <Text style={styles.primaryButtonText}>
                  {selectedPackage ? "Start Plus" : "Select a plan"}
                </Text>
              )}
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.restoreButton}
              onPress={handleRestore}
              disabled={restoring}
            >
              {restoring ? (
                <ActivityIndicator size="small" color="rgba(255,255,255,0.8)" />
              ) : (
                <Text style={styles.restoreButtonText}>Restore purchases</Text>
              )}
            </TouchableOpacity>

            <Text style={styles.legalText}>
              {isWeb
                ? "Preview mode — purchases available in the mobile app"
                : `Payment charged to your ${Platform.OS === "ios" ? "Apple ID" : "Google Play"} account. Renews automatically unless cancelled 24 hours before period end.`}
            </Text>
          </View>
        </SafeAreaView>
      </LinearGradient>

      {/* Toast banner */}
      <Animated.View style={[styles.toast, { opacity: toastOpacity }]} pointerEvents="none">
        <Text style={styles.toastText}>{toastMessage}</Text>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    width: SCREEN_WIDTH,
    height: SCREEN_HEIGHT,
  },
  gradientBackground: {
    ...StyleSheet.absoluteFillObject,
  },
  safeArea: {
    flex: 1,
    width: "100%",
    height: "100%",
  },
  centeredContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 32,
    gap: 16,
  },
  loadingText: {
    fontSize: 16,
    color: "rgba(255, 255, 255, 0.85)",
    marginTop: 16,
  },
  closeButton: {
    position: "absolute",
    top: 16,
    right: 20,
    zIndex: 10,
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "rgba(255, 255, 255, 0.2)",
    justifyContent: "center",
    alignItems: "center",
  },
  closeButtonText: {
    fontSize: 16,
    color: "#fff",
    fontWeight: "600",
  },
  scrollView: {
    flex: 1,
    width: "100%",
  },
  scrollContent: {
    padding: 24,
    paddingTop: 64,
    paddingBottom: 16,
  },
  header: {
    alignItems: "center",
    marginBottom: 24,
  },
  premiumBadge: {
    backgroundColor: "rgba(255, 255, 255, 0.25)",
    paddingHorizontal: 16,
    paddingVertical: 6,
    borderRadius: 99,
    marginBottom: 12,
  },
  premiumBadgeText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#fff",
    letterSpacing: 1.5,
  },
  title: {
    fontSize: 32,
    fontWeight: "bold",
    color: "#fff",
    textAlign: "center",
  },
  subtitle: {
    fontSize: 16,
    color: "rgba(255, 255, 255, 0.85)",
    textAlign: "center",
    marginTop: 8,
  },
  featuresCard: {
    backgroundColor: "rgba(255, 255, 255, 0.15)",
    borderRadius: 20,
    padding: 20,
    marginBottom: 24,
    width: "100%",
  },
  featuresCardTitle: {
    fontSize: 13,
    fontWeight: "600",
    color: "rgba(255, 255, 255, 0.7)",
    textTransform: "uppercase",
    letterSpacing: 1,
    marginBottom: 16,
    textAlign: "center",
  },
  featureRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    marginBottom: 12,
  },
  featureIcon: {
    width: 44,
    height: 44,
    borderRadius: 12,
    justifyContent: "center",
    alignItems: "center",
  },
  featureIconText: {
    fontSize: 20,
  },
  featureTextContainer: {
    flex: 1,
  },
  featureTitle: {
    fontSize: 15,
    fontWeight: "600",
    color: "#fff",
  },
  featureDescription: {
    fontSize: 13,
    color: "rgba(255, 255, 255, 0.75)",
    marginTop: 2,
    lineHeight: 18,
  },

  // Pricing cards — side by side
  pricingRow: {
    flexDirection: "row",
    gap: 12,
    marginBottom: 8,
  },
  pricingCard: {
    flex: 1,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1.5,
    borderColor: "rgba(255, 255, 255, 0.25)",
    backgroundColor: "rgba(255, 255, 255, 0.1)",
    overflow: "hidden",
    alignItems: "center",
    minHeight: 110,
    justifyContent: "center",
  },
  pricingCardSelected: {
    borderColor: "#fff",
    borderWidth: 2,
    backgroundColor: "rgba(255, 255, 255, 0.22)",
  },
  pricingSelectedBar: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    height: 3,
    backgroundColor: "#fff",
  },
  saveBadge: {
    backgroundColor: "#D1FAE5",
    borderRadius: 99,
    paddingHorizontal: 8,
    paddingVertical: 3,
    marginBottom: 8,
  },
  saveBadgeText: {
    fontSize: 11,
    fontWeight: "700",
    color: "#065F46",
  },
  pricingPeriod: {
    fontSize: 14,
    fontWeight: "600",
    color: "rgba(255,255,255,0.85)",
    marginBottom: 4,
    textAlign: "center",
  },
  pricingPrice: {
    fontSize: 22,
    fontWeight: "bold",
    color: "#fff",
    textAlign: "center",
  },
  pricingPer: {
    fontSize: 12,
    color: "rgba(255,255,255,0.65)",
    marginTop: 2,
    textAlign: "center",
  },

  noPackagesContainer: {
    padding: 24,
    alignItems: "center",
  },
  noPackagesText: {
    fontSize: 15,
    color: "rgba(255, 255, 255, 0.85)",
    textAlign: "center",
  },
  devMockButton: {
    marginTop: 16,
    paddingVertical: 10,
    paddingHorizontal: 20,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.4)",
    borderStyle: "dashed",
    alignItems: "center",
  },
  devMockButtonText: {
    color: "rgba(255, 255, 255, 0.7)",
    fontSize: 13,
    textAlign: "center",
  },
  bottomActions: {
    padding: 24,
    paddingBottom: 32,
    gap: 10,
    width: "100%",
  },
  primaryButton: {
    backgroundColor: "#fff",
    paddingVertical: 17,
    borderRadius: 12,
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 8,
  },
  primaryButtonText: {
    color: "#2D7A55",
    fontSize: 17,
    fontWeight: "bold",
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  restoreButton: {
    paddingVertical: 10,
    alignItems: "center",
  },
  restoreButtonText: {
    fontSize: 15,
    color: "rgba(255, 255, 255, 0.85)",
    textDecorationLine: "underline",
  },
  legalText: {
    fontSize: 11,
    color: "rgba(255, 255, 255, 0.55)",
    textAlign: "center",
    lineHeight: 16,
  },

  // Toast banner
  toast: {
    position: "absolute",
    top: 60,
    left: 24,
    right: 24,
    backgroundColor: "#065F46",
    borderRadius: 12,
    paddingVertical: 14,
    paddingHorizontal: 20,
    alignItems: "center",
    zIndex: 200,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 10,
  },
  toastText: {
    fontSize: 15,
    fontWeight: "600",
    color: "#fff",
  },

  // Subscribed celebration styles
  subscribedContainer: {
    flex: 1,
    width: SCREEN_WIDTH,
    height: SCREEN_HEIGHT,
  },
  subscribedGradient: {
    ...StyleSheet.absoluteFillObject,
  },
  subscribedSafeArea: {
    flex: 1,
    width: "100%",
    height: "100%",
  },
  floatingOrb: {
    position: "absolute",
    borderRadius: 999,
    backgroundColor: "rgba(255, 255, 255, 0.1)",
  },
  orb1: {
    width: 200,
    height: 200,
    top: -50,
    right: -50,
  },
  orb2: {
    width: 150,
    height: 150,
    bottom: 100,
    left: -40,
  },
  orb3: {
    width: 100,
    height: 100,
    top: SCREEN_HEIGHT * 0.3,
    right: 20,
  },
  subscribedCloseButton: {
    position: "absolute",
    top: 16,
    right: 20,
    zIndex: 10,
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "rgba(255, 255, 255, 0.2)",
    justifyContent: "center",
    alignItems: "center",
  },
  subscribedCloseText: {
    fontSize: 18,
    color: "#fff",
    fontWeight: "600",
  },
  subscribedContent: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 32,
  },
  celebrationIconContainer: {
    position: "relative",
    marginBottom: 20,
  },
  celebrationGlow: {
    position: "absolute",
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: "rgba(255, 255, 255, 0.2)",
    top: -20,
    left: -20,
  },
  celebrationIcon: {
    fontSize: 80,
  },
  proMemberBadge: {
    backgroundColor: "rgba(255, 255, 255, 0.25)",
    paddingHorizontal: 16,
    paddingVertical: 6,
    borderRadius: 99,
    marginBottom: 16,
  },
  proMemberText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#fff",
    letterSpacing: 1.5,
  },
  subscribedTitle: {
    fontSize: 32,
    fontWeight: "bold",
    color: "#fff",
    textAlign: "center",
    marginBottom: 8,
  },
  subscribedSubtitle: {
    fontSize: 16,
    color: "rgba(255, 255, 255, 0.85)",
    textAlign: "center",
    marginBottom: 32,
  },
  featureCheckRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 12,
  },
  checkCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: "rgba(255, 255, 255, 0.2)",
    justifyContent: "center",
    alignItems: "center",
    marginRight: 12,
  },
  checkMark: {
    fontSize: 14,
    color: "#fff",
    fontWeight: "bold",
  },
  featureCheckText: {
    fontSize: 16,
    color: "#fff",
    fontWeight: "500",
  },
  exploreButton: {
    width: "100%",
    borderRadius: 16,
    overflow: "hidden",
  },
  exploreButtonInner: {
    backgroundColor: "rgba(255, 255, 255, 0.2)",
    paddingVertical: 18,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.3)",
    borderRadius: 16,
  },
  exploreButtonText: {
    color: "#fff",
    fontSize: 18,
    fontWeight: "bold",
  },
});
