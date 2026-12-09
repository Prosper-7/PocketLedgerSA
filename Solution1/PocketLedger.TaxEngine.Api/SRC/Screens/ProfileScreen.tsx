// ============================================================
//  ProfileScreen.tsx
//  Who am I, which profile am I using, and the profile actions:
//    - switch between personal and business profiles
//    - join a business with its code (personal accounts)
//    - manage my business and its members (business owners)
// ============================================================

import React, { useCallback, useState } from "react";
import { View, Text, TouchableOpacity, StyleSheet, ScrollView, RefreshControl } from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import { useAuth } from "../Auth/AuthContext";

export default function ProfileScreen({ navigation }: any) {
  const { user, active, businesses, pendingRequests, chooseProfile, refreshProfiles, signOut } = useAuth();
  const [refreshing, setRefreshing] = useState(false);

  // Pick up approvals that happened while the app was open.
  useFocusEffect(
    useCallback(() => {
      refreshProfiles().catch(() => {});
    }, [refreshProfiles])
  );

  const onRefresh = async () => {
    setRefreshing(true);
    try { await refreshProfiles(); } catch { /* keep what we have */ }
    setRefreshing(false);
  };

  const isPersonal = user?.accountType === "personal";
  const ownsActiveBusiness = active?.kind === "business" && active.role === "owner";
  const canSwitch = isPersonal && businesses.length > 0;

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
    >
      <View style={styles.card}>
        <Text style={styles.name}>{user?.fullName ?? user?.email}</Text>
        <Text style={styles.email}>{user?.email}</Text>
        <View style={styles.badges}>
          <Text style={styles.badge}>{user?.accountType === "business" ? "Business account" : "Personal account"}</Text>
        </View>
      </View>

      <Text style={styles.section}>Profile in use</Text>
      <View style={styles.card}>
        <Text style={styles.activeName}>
          {active?.kind === "business" ? active.businessName : "Personal"}
        </Text>
        <Text style={styles.activeBlurb}>
          {active?.kind === "business"
            ? active.role === "owner" ? "You own this business" : "You have member access"
            : "Your own income, expenses and tax"}
        </Text>
        {canSwitch && (
          <TouchableOpacity style={styles.outlineBtn} onPress={() => chooseProfile(null)}>
            <Text style={styles.outlineBtnText}>Switch profile</Text>
          </TouchableOpacity>
        )}
      </View>

      {ownsActiveBusiness && (
        <>
          <Text style={styles.section}>Business</Text>
          <TouchableOpacity style={styles.row} onPress={() => navigation.navigate("ManageBusiness")}>
            <Text style={styles.rowTitle}>Manage business</Text>
            <Text style={styles.rowBlurb}>See your business code and approve who can access it</Text>
          </TouchableOpacity>
        </>
      )}

      {isPersonal && (
        <>
          <Text style={styles.section}>Businesses</Text>
          <TouchableOpacity style={styles.row} onPress={() => navigation.navigate("JoinBusiness")}>
            <Text style={styles.rowTitle}>Join a business</Text>
            <Text style={styles.rowBlurb}>Enter a business code to request access</Text>
          </TouchableOpacity>

          {pendingRequests.map((name) => (
            <View key={name} style={styles.pendingRow}>
              <Text style={styles.pendingText}>Waiting for approval: {name}</Text>
            </View>
          ))}
        </>
      )}

      <TouchableOpacity style={styles.signOut} onPress={signOut}>
        <Text style={styles.signOutText}>Sign out</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container:      { flex: 1, backgroundColor: "#f5f5f5" },
  content:        { padding: 16, paddingBottom: 40 },
  card:           { backgroundColor: "#fff", borderRadius: 12, padding: 16, shadowColor: "#000", shadowOpacity: 0.06, shadowRadius: 4, elevation: 2 },
  name:           { fontSize: 20, fontWeight: "700", color: "#1a1a1a" },
  email:          { fontSize: 14, color: "#777", marginTop: 2 },
  badges:         { flexDirection: "row", marginTop: 10 },
  badge:          { fontSize: 12, fontWeight: "600", color: "#007AFF", backgroundColor: "#E8F2FF", paddingHorizontal: 10, paddingVertical: 4, borderRadius: 10, overflow: "hidden" },
  section:        { fontSize: 14, fontWeight: "600", color: "#555", marginTop: 22, marginBottom: 8, marginLeft: 4 },
  activeName:     { fontSize: 17, fontWeight: "700", color: "#1a1a1a" },
  activeBlurb:    { fontSize: 13, color: "#777", marginTop: 4 },
  outlineBtn:     { marginTop: 14, padding: 12, alignItems: "center", borderRadius: 10, borderWidth: 1.5, borderColor: "#007AFF" },
  outlineBtnText: { color: "#007AFF", fontWeight: "600", fontSize: 15 },
  row:            { backgroundColor: "#fff", borderRadius: 12, padding: 16, marginBottom: 8, shadowColor: "#000", shadowOpacity: 0.06, shadowRadius: 4, elevation: 2 },
  rowTitle:       { fontSize: 16, fontWeight: "600", color: "#1a1a1a" },
  rowBlurb:       { fontSize: 13, color: "#777", marginTop: 3 },
  pendingRow:     { backgroundColor: "#FFF3CD", borderRadius: 10, padding: 12, marginBottom: 8, borderLeftWidth: 4, borderLeftColor: "#FF9500" },
  pendingText:    { color: "#856404", fontSize: 14 },
  signOut:        { marginTop: 30, alignItems: "center", padding: 12 },
  signOutText:    { color: "#FF3B30", fontSize: 15, fontWeight: "600" },
});
