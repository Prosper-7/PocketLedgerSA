// ============================================================
//  ProfilePickerScreen.tsx
//  A personal user who has been approved into one or more
//  businesses chooses which profile to use right now. Reached
//  after sign-in, and again from Profile > Switch profile.
// ============================================================

import React from "react";
import { Text, TouchableOpacity, StyleSheet, ScrollView } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useAuth } from "../Auth/AuthContext";

export default function ProfilePickerScreen() {
  const { user, businesses, chooseProfile, signOut } = useAuth();

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title}>Which profile do you want to use?</Text>
        <Text style={styles.subtitle}>
          Signed in as {user?.fullName ?? user?.email}. You can switch any time from the Profile tab.
        </Text>

        <TouchableOpacity style={styles.card} onPress={() => chooseProfile({ kind: "personal" })}>
          <Text style={styles.cardTitle}>Personal</Text>
          <Text style={styles.cardBlurb}>Your own income, expenses and tax</Text>
        </TouchableOpacity>

        {businesses.map((b) => (
          <TouchableOpacity
            key={b.businessId}
            style={styles.card}
            onPress={() =>
              chooseProfile({ kind: "business", businessId: b.businessId, businessName: b.businessName, role: b.role })
            }
          >
            <Text style={styles.cardTitle}>{b.businessName}</Text>
            <Text style={styles.cardBlurb}>{b.role === "owner" ? "Business you own" : "Business you have access to"}</Text>
          </TouchableOpacity>
        ))}

        <TouchableOpacity onPress={signOut} style={styles.signOut}>
          <Text style={styles.signOutText}>Sign out</Text>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container:   { flex: 1, backgroundColor: "#f5f5f5" },
  content:     { padding: 24 },
  title:       { fontSize: 24, fontWeight: "700", color: "#1a1a1a" },
  subtitle:    { fontSize: 14, color: "#666", marginTop: 6, marginBottom: 20 },
  card:        { backgroundColor: "#fff", borderRadius: 12, padding: 18, marginBottom: 12, borderLeftWidth: 4, borderLeftColor: "#007AFF", shadowColor: "#000", shadowOpacity: 0.06, shadowRadius: 4, elevation: 2 },
  cardTitle:   { fontSize: 17, fontWeight: "700", color: "#1a1a1a" },
  cardBlurb:   { fontSize: 13, color: "#777", marginTop: 4 },
  signOut:     { marginTop: 24, alignItems: "center", padding: 10 },
  signOutText: { color: "#FF3B30", fontSize: 14, fontWeight: "600" },
});
