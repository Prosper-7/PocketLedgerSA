// ============================================================
//  authClient.ts
//  Sign-up / sign-in, personal & business profiles, and the
//  business-code flow. Talks to the C# service (AuthController,
//  ProfilesController, BusinessController).
// ============================================================

import { taxEngineApi } from "./taxEngineClient";

export type AccountType = "personal" | "business";
export type BusinessRole = "owner" | "member";
export type MemberStatus = "pending" | "approved" | "revoked";

export interface UserSummary {
  userId: number;
  email: string;
  fullName: string | null;
  accountType: AccountType;
}

export interface BusinessSummary {
  businessId: number;
  businessName: string;
  role: BusinessRole;
}

export interface AuthResponse {
  token: string;
  user: UserSummary;
  businesses: BusinessSummary[];
  /** Only present right after a business sign-up. */
  newBusinessCode: string | null;
}

export interface ProfilesResponse {
  user: UserSummary;
  businesses: BusinessSummary[];
  pendingRequests: string[];
}

export interface BusinessDetails {
  businessId: number;
  businessName: string;
  role: BusinessRole;
  /** Only returned to the owner. */
  businessCode: string | null;
}

export interface MemberRow {
  userId: number;
  fullName: string | null;
  email: string;
  status: MemberStatus;
  requestedAt: string;
}

export interface RegisterInput {
  fullName: string;
  email: string;
  password: string;
  accountType: AccountType;
  /** Required when accountType is "business". */
  businessName?: string;
}

const withAuth = (token: string) => ({
  headers: { Authorization: `Bearer ${token}` },
});

export const register = (input: RegisterInput) =>
  taxEngineApi.post<AuthResponse>("/api/auth/register", input);

export const login = (email: string, password: string) =>
  taxEngineApi.post<AuthResponse>("/api/auth/login", { email, password });

export const getProfiles = (token: string) =>
  taxEngineApi.get<ProfilesResponse>("/api/profiles", withAuth(token));

export const joinBusiness = (token: string, code: string) =>
  taxEngineApi.post<{ businessName: string; status: MemberStatus }>(
    "/api/business/join",
    { code },
    withAuth(token)
  );

export const getBusiness = (token: string, businessId: number) =>
  taxEngineApi.get<BusinessDetails>(`/api/business/${businessId}`, withAuth(token));

export const getBusinessMembers = (token: string, businessId: number) =>
  taxEngineApi.get<MemberRow[]>(`/api/business/${businessId}/members`, withAuth(token));

export const decideMember = (
  token: string,
  businessId: number,
  memberUserId: number,
  status: "approved" | "revoked"
) =>
  taxEngineApi.put(
    `/api/business/${businessId}/members/${memberUserId}`,
    { status },
    withAuth(token)
  );

/** Best human-readable message from a failed request. */
export const errorMessage = (e: any): string => {
  if (e?.response?.status === 429) {
    return "Too many attempts. Please wait a few minutes and try again.";
  }
  const serverMessage = e?.response?.data?.message;
  if (typeof serverMessage === "string" && serverMessage.length > 0) {
    return serverMessage;
  }
  // ASP.NET model-validation errors come back as { errors: { Field: ["..."] } }
  const firstValidation = e?.response?.data?.errors
    ? (Object.values(e.response.data.errors)[0] as string[] | undefined)?.[0]
    : undefined;
  if (firstValidation) return firstValidation;
  return "Couldn't reach the server. Check your connection and try again.";
};
