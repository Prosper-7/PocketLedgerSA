// ============================================================
//  ManageBusinessScreen.tsx
//  Business owner only: see the business code, and approve or
//  remove the personal accounts that asked for access.
// ============================================================

import React, { useCallback, useState } from "react";
import {
  View, Text, TouchableOpacity, StyleSheet, ScrollView,
  RefreshControl, ActivityIndicator, Share,
} from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import { useAuth } from "../Auth/AuthContext";
import {
  BusinessDetails, MemberRow, getBusiness, getBusinessMembers, decideMember, errorMessage,
} from "../API/authClient";

export default function ManageBusinessScreen() {
  const { token, active } = useAuth();
  const businessId = active?.kind === "business" ? active.businessId : null;

  const [details, setDetails]   = useState<BusinessDetails | null>(null);
  const [members, setMembers]   = useState<MemberRow[]>([]);
  const [loading, setLoading]   = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [busyId, setBusyId]     = useState<number | null>(null);
  const [error, setError]       = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!token || businessId === null) return;
    try {
      const [d, m] = await Promise.all([
        getBusiness(token, businessId),
        getBusinessMembers(token, businessId),
      ]);
      setDetails(d.data);
      setMembers(m.data);
      setError(null);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [token, businessId]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const decide = async (member: MemberRow, status: "approved" | "revoked") => {
    if (!token || businessId === null) return;
    setBusyId(member.userId);
    try {
      await decideMember(token, businessId, member.userId, status);
      await load();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusyId(null);
    }
  };

  const shareCode = () => {
    if (!details?.businessCode) return;
    Share.share({
      message:
        `Join ${details.businessName} on PocketLedger SA.\n` +
        `Business code: ${details.businessCode}\n` +
        `Use a personal account and choose "Join a business". The owner approves each request.`,
    });
  };

  if (loading) {
    return <View style={styles.center}><ActivityIndicator size="large" color="#007AFF" /></View>;
  }

  const pending  = members.filter((m) => m.status === "pending");
  const approved = members.filter((m) => m.status === "approved");
  const revoked  = members.filter((m) => m.status === "revoked");

  const renderMember = (m: MemberRow) => (
    <View key={m.userId} style={styles.memberRow}>
      <View style={styles.memberInfo}>
        <Text style={styles.memberName}>{m.fullName ?? m.email}</Text>
        <Text style={styles.memberEmail}>{m.email}</Text>
      </View>
      {busyId === m.userId ? (
        <ActivityIndicator color="#007AFF" />
      ) : m.status === "approved" ? (
        <TouchableOpacity onPress={() => decide(m, "revoked")}>
          <Text style={styles.remove}>Remove</Text>
        </TouchableOpacity>
      ) : (
        <TouchableOpacity style={styles.approveBtn} onPress={() => decide(m, "approved")}>
          <Text style={styles.approveText}>{m.status === "revoked" ? "Re-approve" : "Approve"}</Text>
        </TouchableOpacity>
      )}
    </View>
  );

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} />}
    >
      {error && <Text style={styles.error}>{error}</Text>}

      <Text style={styles.business}>{details?.businessName}</Text>
      <Text style={styles.label}>Business code</Text>
      <View style={styles.codeBox}>
        <Text style={styles.code} selectable>{details?.businessCode}</Text>
      </View>
      <TouchableOpacity style={styles.shareBtn} onPress={shareCode}>
        <Text style={styles.shareText}>Share code</Text>
      </TouchableOpacity>
      <Text style={styles.hint}>Anyone with this code can ask for access, but only people you approve get in.</Text>

      <Text style={styles.section}>Waiting for approval ({pending.length})</Text>
      {pending.length === 0 && <Text style={styles.empty}>No pending requests</Text>}
      {pending.map(renderMember)}

      <Text style={styles.section}>Has access ({approved.length})</Text>
      {approved.length === 0 && <Text style={styles.empty}>Nobody yet</Text>}
      {approved.map(renderMember)}

      {revoked.length > 0 && (
        <>
          <Text style={styles.section}>Removed ({revoked.length})</Text>
          {revoked.map(renderMember)}
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container:   { flex: 1, backgroundColor: "#f5f5f5" },
  content:     { padding: 16, paddingBottom: 40 },
  center:      { flex: 1, justifyContent: "center", alignItems: "center" },
  error:       { color: "#FF3B30", marginBottom: 12, fontSize: 14 },
  business:    { fontSize: 22, fontWeight: "700", color: "#1a1a1a" },
  label:       { fontSize: 13, fontWeight: "600", color: "#555", marginTop: 16, marginBottom: 6 },
  codeBox:     { backgroundColor: "#fff", borderRadius: 12, borderWidth: 2, borderColor: "#007AFF", paddingVertical: 16, alignItems: "center" },
  code:        { fontSize: 26, fontWeight: "800", letterSpacing: 2, color: "#007AFF" },
  shareBtn:    { marginTop: 10, padding: 12, alignItems: "center", borderRadius: 10, borderWidth: 1.5, borderColor: "#007AFF" },
  shareText:   { color: "#007AFF", fontWeight: "600", fontSize: 15 },
  hint:        { fontSize: 12, color: "#777", marginTop: 8, lineHeight: 17 },
  section:     { fontSize: 14, fontWeight: "600", color: "#555", marginTop: 24, marginBottom: 8 },
  empty:       { fontSize: 13, color: "#999", marginLeft: 4 },
  memberRow:   { flexDirection: "row", alignItems: "center", backgroundColor: "#fff", borderRadius: 10, padding: 12, marginBottom: 8 },
  memberInfo:  { flex: 1 },
  memberName:  { fontSize: 15, fontWeight: "600", color: "#1a1a1a" },
  memberEmail: { fontSize: 12, color: "#888", marginTop: 2 },
  approveBtn:  { backgroundColor: "#34C759", borderRadius: 8, paddingHorizontal: 14, paddingVertical: 8 },
  approveText: { color: "#fff", fontWeight: "600", fontSize: 13 },
  remove:      { color: "#FF3B30", fontWeight: "600", fontSize: 13 },
});
