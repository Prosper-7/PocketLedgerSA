// ============================================================
//  RegisterScreen.tsx
//  A new user chooses a PERSONAL or BUSINESS account first.
//  Business sign-ups also give the business a name; the unique
//  business code is then shown on BusinessCodeScreen.
// ============================================================

import React, { useState } from "react";
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet,
  ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView,
} from "react-native";
import { useAuth } from "../Auth/AuthContext";
import { AccountType, errorMessage } from "../API/authClient";

const OPTIONS: { value: AccountType; title: string; blurb: string }[] = [
  {
    value: "personal",
    title: "Personal",
    blurb: "Track your own income, expenses and tax. You can also join a business later with its code.",
  },
  {
    value: "business",
    title: "Business",
    blurb: "Set up a business. You get a unique business code to share with the people you want to give access.",
  },
];

export default function RegisterScreen({ navigation }: any) {
  const { signUp } = useAuth();
  const [accountType, setAccountType] = useState<AccountType>("personal");
  const [fullName, setFullName]       = useState("");
  const [businessName, setBusinessName] = useState("");
  const [email, setEmail]             = useState("");
  const [password, setPassword]       = useState("");
  const [busy, setBusy]               = useState(false);
  const [error, setError]             = useState<string | null>(null);

  const submit = async () => {
    if (!fullName.trim()) return setError("Enter your name.");
    if (accountType === "business" && !businessName.trim()) return setError("Enter your business name.");
    if (!email.trim()) return setError("Enter your email address.");
    if (password.length < 8) return setError("Password must be at least 8 characters.");

    setBusy(true);
    setError(null);
    try {
      await signUp({
        fullName: fullName.trim(),
        email,
        password,
        accountType,
        businessName: accountType === "business" ? businessName.trim() : undefined,
      });
    } catch (e) {
      setError(errorMessage(e));
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <Text style={styles.heading}>What kind of account do you need?</Text>

        {OPTIONS.map((o) => {
          const selected = accountType === o.value;
          return (
            <TouchableOpacity
              key={o.value}
              style={[styles.option, selected && styles.optionSelected]}
              onPress={() => setAccountType(o.value)}
              accessibilityRole="radio"
              accessibilityState={{ selected }}
            >
              <Text style={[styles.optionTitle, selected && styles.optionTitleSelected]}>{o.title}</Text>
              <Text style={styles.optionBlurb}>{o.blurb}</Text>
            </TouchableOpacity>
          );
        })}

        <Text style={styles.label}>Your full name</Text>
        <TextInput style={styles.input} value={fullName} onChangeText={setFullName} placeholder="Thandi Mokoena" />

        {accountType === "business" && (
          <>
            <Text style={styles.label}>Business name</Text>
            <TextInput
              style={styles.input}
              value={businessName}
              onChangeText={setBusinessName}
              placeholder="Mokoena Catering (Pty) Ltd"
            />
          </>
        )}

        <Text style={styles.label}>Email</Text>
        <TextInput
          style={styles.input}
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="email-address"
          placeholder="you@example.com"
        />

        <Text style={styles.label}>Password</Text>
        <TextInput
          style={styles.input}
          value={password}
          onChangeText={setPassword}
          secureTextEntry
          placeholder="At least 8 characters"
        />

        {error && <Text style={styles.error}>{error}</Text>}

        <TouchableOpacity style={[styles.button, busy && styles.buttonDisabled]} onPress={submit} disabled={busy}>
          {busy ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.buttonText}>
              {accountType === "business" ? "Create business account" : "Create personal account"}
            </Text>
          )}
        </TouchableOpacity>

        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.linkWrap}>
          <Text style={styles.link}>Already have an account? Sign in</Text>
        </TouchableOpacity>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex:                { flex: 1, backgroundColor: "#f5f5f5" },
  container:           { padding: 24, paddingBottom: 48 },
  heading:             { fontSize: 20, fontWeight: "700", color: "#1a1a1a", marginBottom: 14 },
  option:              { backgroundColor: "#fff", borderRadius: 12, borderWidth: 2, borderColor: "#e3e3e3", padding: 16, marginBottom: 10 },
  optionSelected:      { borderColor: "#007AFF", backgroundColor: "#F0F7FF" },
  optionTitle:         { fontSize: 16, fontWeight: "700", color: "#333" },
  optionTitleSelected: { color: "#007AFF" },
  optionBlurb:         { fontSize: 13, color: "#666", marginTop: 4, lineHeight: 18 },
  label:               { fontSize: 13, fontWeight: "600", color: "#333", marginBottom: 6, marginTop: 14 },
  input:               { backgroundColor: "#fff", borderRadius: 10, borderWidth: 1, borderColor: "#ddd", padding: 14, fontSize: 16 },
  error:               { color: "#FF3B30", marginTop: 14, fontSize: 14 },
  button:              { backgroundColor: "#007AFF", borderRadius: 10, padding: 16, alignItems: "center", marginTop: 24 },
  buttonDisabled:      { opacity: 0.6 },
  buttonText:          { color: "#fff", fontSize: 16, fontWeight: "600" },
  linkWrap:            { marginTop: 20, alignItems: "center" },
  link:                { color: "#007AFF", fontSize: 14, fontWeight: "500" },
});
