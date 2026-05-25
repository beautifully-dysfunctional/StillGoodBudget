/**
 * Expo config plugin: Google Assistant App Actions
 *
 * What this does:
 *  1. Writes android/app/src/main/res/xml/shortcuts.xml with a
 *     CREATE_MONEY_TRANSFER capability that maps voice params to our
 *     stillgood://add-expense deep link.
 *  2. Adds <meta-data android:name="android.app.shortcuts" …> inside the
 *     main <activity> of AndroidManifest.xml so Android knows about the file.
 *  3. Ensures the main <activity> has an <intent-filter> for the
 *     stillgood:// scheme so the deep link actually opens the app.
 *
 * NOTE: App Actions only work in a custom dev build or production build —
 * they do NOT work in Expo Go.
 */

const { withAndroidManifest, withDangerousMod } = require('@expo/config-plugins');
const fs = require('fs');
const path = require('path');

const SHORTCUTS_XML = `<?xml version="1.0" encoding="utf-8"?>
<shortcuts xmlns:android="http://schemas.android.com/apk/res/android">

  <!--
    Google Assistant App Action: Log an expense by voice.

    Trigger phrases (examples):
      "Hey Google, tell Still Good I spent $100 at Walmart"
      "Hey Google, log $50 at Target with Still Good"
      "Hey Google, add a $25 expense at Starbucks in Still Good"

    The CREATE_MONEY_TRANSFER BII maps:
      transaction.amount.value  → ?amount=
      transaction.recipient.name → ?note=   (we repurpose "recipient" as the merchant/note)

    targetPackage / targetClass must match the app's applicationId.
    Currently: com.placeholder.app
    Update these when the real bundle ID is set.
  -->
  <capability android:name="actions.intent.CREATE_MONEY_TRANSFER">
    <intent
      android:action="android.intent.action.VIEW"
      android:targetPackage="com.placeholder.app"
      android:targetClass="com.placeholder.app.MainActivity">
      <url-template
        android:value="stillgood://add-expense?amount={transaction.amount.value}&amp;note={transaction.recipient.name}" />
      <parameter
        android:name="transaction.amount.value"
        android:key="amount" />
      <parameter
        android:name="transaction.recipient.name"
        android:key="note" />
    </intent>
  </capability>

</shortcuts>
`;

/**
 * Step 1 — write shortcuts.xml into the Android res/xml directory.
 */
function withShortcutsXml(config) {
  return withDangerousMod(config, [
    'android',
    async (cfg) => {
      const xmlDir = path.join(
        cfg.modRequest.platformProjectRoot,
        'app',
        'src',
        'main',
        'res',
        'xml'
      );
      fs.mkdirSync(xmlDir, { recursive: true });
      const dest = path.join(xmlDir, 'shortcuts.xml');
      fs.writeFileSync(dest, SHORTCUTS_XML, 'utf8');
      console.log('[withGoogleAssistant] Wrote', dest);
      return cfg;
    },
  ]);
}

/**
 * Step 2 — patch AndroidManifest.xml:
 *   a) Add <meta-data android:name="android.app.shortcuts" …> to main activity.
 *   b) Add stillgood:// intent-filter to main activity (if not already present).
 */
function withManifestChanges(config) {
  return withAndroidManifest(config, (cfg) => {
    const manifest = cfg.modResults;
    const application = manifest.manifest.application?.[0];
    if (!application) return cfg;

    // Find the main (launcher) activity
    const activities = application.activity ?? [];
    const mainActivity = activities.find((act) => {
      const filters = act['intent-filter'] ?? [];
      return filters.some((f) => {
        const actions = f.action ?? [];
        return actions.some(
          (a) => a.$?.['android:name'] === 'android.intent.action.MAIN'
        );
      });
    });

    if (!mainActivity) {
      console.warn('[withGoogleAssistant] Could not find main activity — skipping manifest patch');
      return cfg;
    }

    // --- a) meta-data for shortcuts.xml ---
    if (!mainActivity['meta-data']) mainActivity['meta-data'] = [];
    const alreadyHasShortcuts = mainActivity['meta-data'].some(
      (m) => m.$?.['android:name'] === 'android.app.shortcuts'
    );
    if (!alreadyHasShortcuts) {
      mainActivity['meta-data'].push({
        $: {
          'android:name': 'android.app.shortcuts',
          'android:resource': '@xml/shortcuts.xml',
        },
      });
      console.log('[withGoogleAssistant] Added android.app.shortcuts meta-data');
    }

    // --- b) stillgood:// intent-filter ---
    if (!mainActivity['intent-filter']) mainActivity['intent-filter'] = [];
    const alreadyHasDeepLink = mainActivity['intent-filter'].some((f) => {
      const data = f.data ?? [];
      return data.some((d) => d.$?.['android:scheme'] === 'stillgood');
    });
    if (!alreadyHasDeepLink) {
      mainActivity['intent-filter'].push({
        action: [{ $: { 'android:name': 'android.intent.action.VIEW' } }],
        category: [
          { $: { 'android:name': 'android.intent.category.DEFAULT' } },
          { $: { 'android:name': 'android.intent.category.BROWSABLE' } },
        ],
        data: [{ $: { 'android:scheme': 'stillgood' } }],
      });
      console.log('[withGoogleAssistant] Added stillgood:// intent-filter');
    }

    return cfg;
  });
}

/**
 * Compose both modifications.
 */
module.exports = function withGoogleAssistant(config) {
  config = withShortcutsXml(config);
  config = withManifestChanges(config);
  return config;
};
