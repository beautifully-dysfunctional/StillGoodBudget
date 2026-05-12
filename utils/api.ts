import Constants from "expo-constants";
import { Platform } from "react-native";
import * as SecureStore from "expo-secure-store";
import { BEARER_TOKEN_KEY } from "@/lib/auth";
import type {
  UserProfile,
  IncomeSource,
  Budget,
  Bill,
  PaycheckCycle,
  ManualExpense,
  SavingsHistory,
  HomeData,
  BillSuggestion,
  PlaidStatus,
} from "@/types";

export const BACKEND_URL = Constants.expoConfig?.extra?.backendUrl || "";

export const isBackendConfigured = (): boolean => {
  return !!BACKEND_URL && BACKEND_URL.length > 0;
};

export const getBearerToken = async (): Promise<string | null> => {
  try {
    if (Platform.OS === "web") {
      return localStorage.getItem(BEARER_TOKEN_KEY);
    } else {
      return await SecureStore.getItemAsync(BEARER_TOKEN_KEY);
    }
  } catch (error) {
    console.error("[API] Error retrieving bearer token:", error);
    return null;
  }
};

export const apiCall = async <T = unknown>(
  endpoint: string,
  options?: RequestInit
): Promise<T> => {
  if (!isBackendConfigured()) {
    throw new Error("Backend URL not configured. Please rebuild the app.");
  }

  const url = `${BACKEND_URL}${endpoint}`;

  const fetchOptions: RequestInit = {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...options?.headers,
    },
  };

  const token = await getBearerToken();
  if (token) {
    fetchOptions.headers = {
      ...fetchOptions.headers,
      Authorization: `Bearer ${token}`,
    };
  }

  console.log(`[API] ${options?.method || 'GET'} ${endpoint}`);
  const response = await fetch(url, fetchOptions);

  if (!response.ok) {
    const text = await response.text();
    console.error(`[API] Error ${response.status} for ${endpoint}:`, text);
    throw new Error(`API error: ${response.status} - ${text}`);
  }

  return response.json();
};

export const apiGet = async <T = unknown>(endpoint: string): Promise<T> => {
  return apiCall<T>(endpoint, { method: "GET" });
};

export const apiPost = async <T = unknown>(endpoint: string, data: unknown): Promise<T> => {
  return apiCall<T>(endpoint, {
    method: "POST",
    body: JSON.stringify(data),
  });
};

export const apiPut = async <T = unknown>(endpoint: string, data: unknown): Promise<T> => {
  return apiCall<T>(endpoint, {
    method: "PUT",
    body: JSON.stringify(data),
  });
};

export const apiPatch = async <T = unknown>(endpoint: string, data: unknown): Promise<T> => {
  return apiCall<T>(endpoint, {
    method: "PATCH",
    body: JSON.stringify(data),
  });
};

export const apiDelete = async <T = unknown>(endpoint: string, data: unknown = {}): Promise<T> => {
  return apiCall<T>(endpoint, {
    method: "DELETE",
    body: JSON.stringify(data),
  });
};

export const authenticatedApiCall = async <T = unknown>(
  endpoint: string,
  options?: RequestInit
): Promise<T> => {
  const token = await getBearerToken();

  if (!token) {
    throw new Error("Authentication token not found. Please sign in.");
  }

  return apiCall<T>(endpoint, {
    ...options,
    headers: {
      ...options?.headers,
      Authorization: `Bearer ${token}`,
    },
  });
};

export const authenticatedGet = async <T = unknown>(endpoint: string): Promise<T> => {
  return authenticatedApiCall<T>(endpoint, { method: "GET" });
};

export const authenticatedPost = async <T = unknown>(endpoint: string, data: unknown): Promise<T> => {
  return authenticatedApiCall<T>(endpoint, {
    method: "POST",
    body: JSON.stringify(data),
  });
};

export const authenticatedPut = async <T = unknown>(endpoint: string, data: unknown): Promise<T> => {
  return authenticatedApiCall<T>(endpoint, {
    method: "PUT",
    body: JSON.stringify(data),
  });
};

export const authenticatedPatch = async <T = unknown>(endpoint: string, data: unknown): Promise<T> => {
  return authenticatedApiCall<T>(endpoint, {
    method: "PATCH",
    body: JSON.stringify(data),
  });
};

export const authenticatedDelete = async <T = unknown>(endpoint: string, data: unknown = {}): Promise<T> => {
  return authenticatedApiCall<T>(endpoint, {
    method: "DELETE",
    body: JSON.stringify(data),
  });
};

// ─── Typed API helpers ───────────────────────────────────────────────────────

export const getProfile = (): Promise<UserProfile> =>
  apiGet<UserProfile>("/api/profile");

export const updateProfile = (data: Partial<UserProfile>): Promise<UserProfile> =>
  apiPut<UserProfile>("/api/profile", data);

export const getHomeData = (): Promise<HomeData> =>
  apiGet<HomeData>("/api/home");

export const listIncomeSources = (): Promise<IncomeSource[]> =>
  apiGet<IncomeSource[]>("/api/income-sources");

export const createIncomeSource = (data: Partial<IncomeSource>): Promise<IncomeSource> =>
  apiPost<IncomeSource>("/api/income-sources", data);

export const updateIncomeSource = (id: string, data: Partial<IncomeSource>): Promise<IncomeSource> =>
  apiPut<IncomeSource>(`/api/income-sources/${id}`, data);

export const deleteIncomeSource = (id: string): Promise<void> =>
  apiDelete<void>(`/api/income-sources/${id}`);

export const getBudget = (): Promise<Budget> =>
  apiGet<Budget>("/api/budget");

export const updateBudget = (data: Partial<Budget>): Promise<Budget> =>
  apiPut<Budget>("/api/budget", data);

export const listBills = (): Promise<Bill[]> =>
  apiGet<Bill[]>("/api/bills");

export const createBill = (data: Partial<Bill>): Promise<Bill> =>
  apiPost<Bill>("/api/bills", data);

export const updateBill = (id: string, data: Partial<Bill>): Promise<Bill> =>
  apiPut<Bill>(`/api/bills/${id}`, data);

export const deleteBill = (id: string): Promise<void> =>
  apiDelete<void>(`/api/bills/${id}`);

export const getCurrentCycle = (): Promise<PaycheckCycle> =>
  apiGet<PaycheckCycle>("/api/paycheck-cycles/current");

export const createPaycheckCycle = (data: Partial<PaycheckCycle>): Promise<PaycheckCycle> =>
  apiPost<PaycheckCycle>("/api/paycheck-cycles", data);

export const updatePaycheckCycle = (id: string, data: Partial<PaycheckCycle>): Promise<PaycheckCycle> =>
  apiPut<PaycheckCycle>(`/api/paycheck-cycles/${id}`, data);

export const recalculateCycle = (id: string): Promise<PaycheckCycle> =>
  apiPost<PaycheckCycle>(`/api/paycheck-cycles/${id}/recalculate`, {});

export const listExpenses = (cycleId?: string): Promise<ManualExpense[]> => {
  const query = cycleId ? `?cycle_id=${cycleId}` : "";
  return apiGet<ManualExpense[]>(`/api/expenses${query}`);
};

export const createExpense = (data: Partial<ManualExpense>): Promise<ManualExpense> =>
  apiPost<ManualExpense>("/api/expenses", data);

export const deleteExpense = (id: string): Promise<void> =>
  apiDelete<void>(`/api/expenses/${id}`);

export const listSavings = (): Promise<SavingsHistory[]> =>
  apiGet<SavingsHistory[]>("/api/savings");

export const createSavingsEntry = (data: Partial<SavingsHistory>): Promise<SavingsHistory> =>
  apiPost<SavingsHistory>("/api/savings", data);

// Trigger cycle reset check (call on every app launch)
export const checkCycleReset = (): Promise<{ reset: boolean; new_cycle?: PaycheckCycle; next_pay_date?: string }> =>
  apiPost('/api/cycle-reset', {});

// Register/refresh push token
export const registerPushToken = (token: string): Promise<{ success: boolean }> =>
  apiPost('/api/register-push-token', { token });

// ─── Plaid ────────────────────────────────────────────────────────────────────

export const getPlaidLinkToken = (): Promise<{ link_token: string }> =>
  apiPost('/api/plaid/link-token', {});

export const exchangePlaidToken = (data: { public_token: string; institution_name: string }): Promise<{ success: boolean; institution_name: string }> =>
  apiPost('/api/plaid/exchange-token', data);

export const triggerPlaidSync = (): Promise<{ synced: number; processed: number }> =>
  apiPost('/api/plaid/sync', {});

export const getPlaidStatus = (): Promise<PlaidStatus> =>
  apiGet<PlaidStatus>('/api/plaid/status');

export const disconnectPlaid = (): Promise<{ success: boolean }> =>
  apiPost('/api/plaid/disconnect', {});

export const getBillSuggestions = (): Promise<BillSuggestion[]> =>
  apiGet<BillSuggestion[]>('/api/bill-suggestions');

export const confirmBillSuggestion = (id: string): Promise<{ success: boolean; bill: Bill }> =>
  apiPost(`/api/bill-suggestions/${id}/confirm`, {});

export const dismissBillSuggestion = (id: string): Promise<{ success: boolean }> =>
  apiPost(`/api/bill-suggestions/${id}/dismiss`, {});
