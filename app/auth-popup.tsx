import React from "react";
import { View, Text, StyleSheet } from "react-native";

// OAuth popup flow removed — social sign-in is no longer supported.
// This screen is kept as a stub so existing deep links don't crash.
export default function AuthPopupScreen() {
  return (
    <View style={styles.container}>
      <Text style={styles.text}>Sign in is not available via this route.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#fff",
  },
  text: {
    fontSize: 16,
    color: "#333",
    textAlign: "center",
    paddingHorizontal: 24,
  },
});
