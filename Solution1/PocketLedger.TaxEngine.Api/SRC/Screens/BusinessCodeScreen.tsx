// ============================================================
//  BusinessCodeScreen.tsx
//  Shown once, straight after a business sign-up, so the owner
//  can keep their unique business code. The owner can always see
//  it again under Profile > Manage business.
// ============================================================

import React from "react";
import { View, Text, TouchableOpacity, StyleSheet, Share } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useAuth } from "../Auth/AuthContext";

export default function BusinessCodeScreen() {
  const { newBusinessCode, businesses, dismissNewBusinessCode } = useAuth();
  const businessName = businesses[0]?.businessName ?? "your business";

  const share = () =>
    Share.share({
      message:
        `Join ${businessName} on PocketLedger SA.\n` +
        `Business code: ${newBusinessCode}\n` +
        `Create or sign in to a personal account, then choose "Join a business" and enter this code. ` +
        `The owner approves each request.`,
    });

  return (
    <SafeAreaView style={styles.container}>
      <Text style={styles.title}>Your business code</Text>
      <Text style={styles.body}>
        {businessName} now has its own unique code. Keep it somewhere safe.
      </Text>

      <View style={styles.codeBox}>
        <Text style={styles.code} selectable accessibilityLabel={`Business code ${newBusinessCode}`}>
          {newBusinessCode}
        </Text>
      </View>

      <Text style={styles.note}>
        Personal accounts enter this code to ask for access, and nobody gets in until you approve them.
        Only share it with people you trust. You can find it again under Profile {">"} Manage business.
      </Text>

      <TouchableOpacity style={styles.secondary} onPress={share}>
        <Text style={styles.secondaryText}>Share code</Text>
      </TouchableOpacity>

      <TouchableOpacity style={styles.primary} onPress={dismissNewBusinessCode}>
        <Text style={styles.primaryText}>I've saved my code</Text>
      </TouchableOpacity>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container:     { flex: 1, backgroundColor: "#f5f5f5", padding: 24, justifyContent: "center" },
  title:         { fontSize: 26, fontWeight: "700", color: "#1a1a1a", textAlign: "center" },
  body:          { fontSize: 15, color: "#555", textAlign: "center", marginTop: 8 },
  codeBox:       { backgroundColor: "#fff", borderRadius: 14, borderWidth: 2, borderColor: "#007AFF", paddingVertical: 24, marginVertical: 24, alignItems: "center" },
  code:          { fontSize: 30, fontWeight: "800", letterSpacing: 2, color: "#007AFF", fontVariant: ["tabular-nums"] },
  note:          { fontSize: 13, color: "#666", lineHeight: 19, textAlign: "center" },
  secondary:     { marginTop: 24, padding: 14, alignItems: "center", borderRadius: 10, borderWidth: 1.5, borderColor: "#007AFF" },
  secondaryText: { color: "#007AFF", fontSize: 16, fontWeight: "600" },
  primary:       { marginTop: 12, backgroundColor: "#007AFF", padding: 16, alignItems: "center", borderRadius: 10 },
  primaryText:   { color: "#fff", fontSize: 16, fontWeight: "600" },
});
