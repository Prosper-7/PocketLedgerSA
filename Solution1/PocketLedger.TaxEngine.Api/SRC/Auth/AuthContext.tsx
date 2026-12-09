// ============================================================
//  AuthContext.tsx
//  Holds the signed-in user and WHICH PROFILE they are using.
//
//  A person signs up as either a personal or a business account.
//    - business account  -> always works inside its own business.
//    - personal account  -> works in their personal profile, or in
//      any business that approved them (after they entered its code).
//      If they have both, they choose which one to use.
//
//  The session lives in memory only, so the user signs in again after
//  the app is closed. Persisting the token (e.g. expo-secure-store)
//  would slot in at applySession / signOut.
// ============================================================

import React, { createContext, useCallback, useContext, useMemo, useState } from "react";
import * as api from "../API/authClient";

export type ActiveProfile =
  | { kind: "personal" }
  | { kind: "business"; businessId: number; businessName: string; role: api.BusinessRole };

interface AuthState {
  token: string | null;
  user: api.UserSummary | null;
  /** Businesses this user owns, or has been approved into. */
  businesses: api.BusinessSummary[];
  /** Businesses a personal user asked to join and is still waiting on. */
  pendingRequests: string[];
  /** The profile in use. Null means the user still has to choose. */
  active: ActiveProfile | null;
  /** Set right after a business sign-up until the user confirms they saved it. */
  newBusinessCode: string | null;

  signIn: (email: string, password: string) => Promise<void>;
  signUp: (input: api.RegisterInput) => Promise<void>;
  signOut: () => void;
  /** Pass null to go back to the profile picker. */
  chooseProfile: (profile: ActiveProfile | null) => void;
  refreshProfiles: () => Promise<void>;
  dismissNewBusinessCode: () => void;
}

const AuthContext = createContext<AuthState | undefined>(undefined);

const asBusinessProfile = (b: api.BusinessSummary): ActiveProfile => ({
  kind: "business",
  businessId: b.businessId,
  businessName: b.businessName,
  role: b.role,
});

/** Picks the profile automatically when there is no real choice to make. */
const defaultProfile = (
  user: api.UserSummary,
  businesses: api.BusinessSummary[]
): ActiveProfile | null => {
  if (user.accountType === "business") {
    return businesses.length > 0 ? asBusinessProfile(businesses[0]) : null;
  }
  return businesses.length === 0 ? { kind: "personal" } : null;
};

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<api.UserSummary | null>(null);
  const [businesses, setBusinesses] = useState<api.BusinessSummary[]>([]);
  const [pendingRequests, setPendingRequests] = useState<string[]>([]);
  const [active, setActive] = useState<ActiveProfile | null>(null);
  const [newBusinessCode, setNewBusinessCode] = useState<string | null>(null);

  const applySession = useCallback((auth: api.AuthResponse) => {
    setToken(auth.token);
    setUser(auth.user);
    setBusinesses(auth.businesses);
    setPendingRequests([]);
    setActive(defaultProfile(auth.user, auth.businesses));
    setNewBusinessCode(auth.newBusinessCode);
  }, []);

  const signIn = useCallback(
    async (email: string, password: string) => {
      const res = await api.login(email.trim(), password);
      applySession(res.data);
    },
    [applySession]
  );

  const signUp = useCallback(
    async (input: api.RegisterInput) => {
      const res = await api.register({ ...input, email: input.email.trim() });
      applySession(res.data);
    },
    [applySession]
  );

  const signOut = useCallback(() => {
    setToken(null);
    setUser(null);
    setBusinesses([]);
    setPendingRequests([]);
    setActive(null);
    setNewBusinessCode(null);
  }, []);

  const refreshProfiles = useCallback(async () => {
    if (!token) return;
    const res = await api.getProfiles(token);
    setUser(res.data.user);
    setBusinesses(res.data.businesses);
    setPendingRequests(res.data.pendingRequests);

    // If the profile in use no longer exists (access removed), fall back safely.
    setActive((current) => {
      if (current?.kind === "business") {
        const stillThere = res.data.businesses.some((b) => b.businessId === current.businessId);
        if (!stillThere) return defaultProfile(res.data.user, res.data.businesses);
      }
      return current ?? defaultProfile(res.data.user, res.data.businesses);
    });
  }, [token]);

  const value = useMemo<AuthState>(
    () => ({
      token,
      user,
      businesses,
      pendingRequests,
      active,
      newBusinessCode,
      signIn,
      signUp,
      signOut,
      chooseProfile: setActive,
      refreshProfiles,
      dismissNewBusinessCode: () => setNewBusinessCode(null),
    }),
    [token, user, businesses, pendingRequests, active, newBusinessCode, signIn, signUp, signOut, refreshProfiles]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside <AuthProvider>");
  return ctx;
}
