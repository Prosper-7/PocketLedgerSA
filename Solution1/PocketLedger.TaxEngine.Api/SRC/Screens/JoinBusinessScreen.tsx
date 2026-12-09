// ============================================================
//  JoinBusinessScreen.tsx
//  A personal account enters a business code. This only sends a
//  request: the business owner still has to approve it.
// ============================================================

import React, { useState } from "react";
import { View, Text, TextInput, TouchableOpacity, StyleSheet, ActivityIndicator, Alert } from "react-native";
import { useAuth } from "../Auth/AuthContext";
import { joinBusiness, errorMessage } from "../API/authClient";

export default function JoinBusinessScreen({ navigation }: any) {
  const { token, refreshProfiles } = useAuth();
  const [code, setCode]   = useState("");
  const [busy, setBusy]   = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    if (!token) return;
    if (!code.trim()) return setError("Enter the business code.");

    setBusy(true);
    setError(null);
    try {
      const res = await joinBusiness(token, code);
      await refreshProfiles().catch(() => {});
      Alert.alert(
        "Request sent",
        `${res.data.businessName} will get your request. You'll have access once the owner approves it.`,
        [{ text: "OK", onPress: () => navigation.goBack() }]
      );
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={styles.container}>
      <Text style={styles.heading}>Join a business</Text>
      <Text style={styles.body}>
        Ask the business owner for their business code. It looks like PLB-ABCD-1234.
      </Text>

      <TextInput
        style={styles.input}
        value={code}
        onChangeText={setCode}
        autoCapitalize="characters"
        autoCorrect={false}
        placeholder="PLB-XXXX-XXXX"
        maxLength={16}
        onSubmitEditing={submit}
      />

      {error && <Text style={styles.error}>{error}</Text>}

      <TouchableOpacity style={[styles.button, busy && styles.buttonDisabled]} onPress={submit} disabled={busy}>
        {busy ? <ActivityIndicator color="#fff" /> : <Text style={styles.buttonText}>Request access</Text>}
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container:      { flex: 1, backgroundColor: "#f5f5f5", padding: 24 },
  heading:        { fontSize: 22, fontWeight: "700", color: "#1a1a1a" },
  body:           { fontSize: 14, color: "#666", marginTop: 6, marginBottom: 20, lineHeight: 20 },
  input:          { backgroundColor: "#fff", borderRadius: 10, borderWidth: 1, borderColor: "#ddd", padding: 14, fontSize: 20, letterSpacing: 1.5, textAlign: "center" },
  error:          { color: "#FF3B30", marginTop: 14, fontSize: 14 },
  button:         { backgroundColor: "#007AFF", borderRadius: 10, padding: 16, alignItems: "center", marginTop: 24 },
  buttonDisabled: { opacity: 0.6 },
  buttonText:     { color: "#fff", fontSize: 16, fontWeight: "600" },
});
