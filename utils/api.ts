import { supabase } from '@/lib/supabase';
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
} from '@/types';

async function getUserId(): Promise<string> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error('Not authenticated');
  return user.id;
}

// ─── Profile ─────────────────────────────────────────────────────────────────

export async function getProfile(): Promise<UserProfile> {
  const userId = await getUserId();
  console.log('[API] getProfile for user:', userId);
  const { data, error } = await supabase
    .from('users')
    .select('*')
    .eq('id', userId)
    .single();
  if (error) throw new Error(error.message);
  return data as UserProfile;
}

export async function updateProfile(updates: Partial<UserProfile>): Promise<UserProfile> {
  const userId = await getUserId();
  console.log('[API] updateProfile:', updates);
  const { data, error } = await supabase
    .from('users')
    .update(updates)
    .eq('id', userId)
    .select()
    .single();
  if (error) throw new Error(error.message);
  return data as UserProfile;
}

// ─── Income Sources ───────────────────────────────────────────────────────────

export async function listIncomeSources(): Promise<IncomeSource[]> {
  const userId = await getUserId();
  console.log('[API] listIncomeSources');
  const { data, error } = await supabase
    .from('income_sources')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: true });
  if (error) throw new Error(error.message);
  return (data ?? []) as IncomeSource[];
}

export async function createIncomeSource(input: Partial<IncomeSource>): Promise<IncomeSource> {
  const userId = await getUserId();
  console.log('[API] createIncomeSource:', input);
  const { data, error } = await supabase
    .from('income_sources')
    .insert({ ...input, user_id: userId })
    .select()
    .single();
  if (error) throw new Error(error.message);
  return data as IncomeSource;
}

export async function updateIncomeSource(id: string, updates: Partial<IncomeSource>): Promise<IncomeSource> {
  const userId = await getUserId();
  console.log('[API] updateIncomeSource:', id, updates);
  const { data, error } = await supabase
    .from('income_sources')
    .update(updates)
    .eq('id', id)
    .eq('user_id', userId)
    .select()
    .single();
  if (error) throw new Error(error.message);
  return data as IncomeSource;
}

export async function deleteIncomeSource(id: string): Promise<void> {
  const userId = await getUserId();
  console.log('[API] deleteIncomeSource:', id);
  const { error } = await supabase
    .from('income_sources')
    .delete()
    .eq('id', id)
    .eq('user_id', userId);
  if (error) throw new Error(error.message);
}

// ─── Budget ───────────────────────────────────────────────────────────────────

export async function getBudget(): Promise<Budget> {
  const userId = await getUserId();
  console.log('[API] getBudget');
  const { data, error } = await supabase
    .from('budgets')
    .select('*')
    .eq('user_id', userId)
    .single();
  if (error) {
    // Return defaults if no budget row yet
    return { id: '', user_id: userId, food_budget: 150, gas_budget: 80, spending_buffer: 50, savings_goal: 0 };
  }
  return data as Budget;
}

export async function updateBudget(updates: Partial<Budget>): Promise<Budget> {
  const userId = await getUserId();
  console.log('[API] updateBudget:', updates);
  const { data, error } = await supabase
    .from('budgets')
    .upsert({ ...updates, user_id: userId }, { onConflict: 'user_id' })
    .select()
    .single();
  if (error) throw new Error(error.message);
  return data as Budget;
}

// ─── Bills ────────────────────────────────────────────────────────────────────

export async function listBills(): Promise<Bill[]> {
  const userId = await getUserId();
  console.log('[API] listBills');
  const { data, error } = await supabase
    .from('bills')
    .select('*')
    .eq('user_id', userId)
    .order('due_day', { ascending: true });
  if (error) throw new Error(error.message);
  return (data ?? []) as Bill[];
}

export async function createBill(input: Partial<Bill>): Promise<Bill> {
  const userId = await getUserId();
  console.log('[API] createBill:', input);
  const { data, error } = await supabase
    .from('bills')
    .insert({ ...input, user_id: userId })
    .select()
    .single();
  if (error) throw new Error(error.message);
  return data as Bill;
}

export async function updateBill(id: string, updates: Partial<Bill>): Promise<Bill> {
  const userId = await getUserId();
  console.log('[API] updateBill:', id, updates);
  const { data, error } = await supabase
    .from('bills')
    .update(updates)
    .eq('id', id)
    .eq('user_id', userId)
    .select()
    .single();
  if (error) throw new Error(error.message);
  return data as Bill;
}

export async function deleteBill(id: string): Promise<void> {
  const userId = await getUserId();
  console.log('[API] deleteBill:', id);
  const { error } = await supabase
    .from('bills')
    .delete()
    .eq('id', id)
    .eq('user_id', userId);
  if (error) throw new Error(error.message);
}

// ─── Paycheck Cycles ──────────────────────────────────────────────────────────

export async function getCurrentCycle(): Promise<PaycheckCycle> {
  const userId = await getUserId();
  console.log('[API] getCurrentCycle');
  const { data, error } = await supabase
    .from('paycheck_cycles')
    .select('*')
    .eq('user_id', userId)
    .eq('is_complete', false)
    .order('created_at', { ascending: false })
    .limit(1)
    .single();
  if (error) throw new Error(error.message);
  return data as PaycheckCycle;
}

export async function createPaycheckCycle(input: Partial<PaycheckCycle>): Promise<PaycheckCycle> {
  const userId = await getUserId();
  console.log('[API] createPaycheckCycle:', input);
  const { data, error } = await supabase
    .from('paycheck_cycles')
    .insert({ ...input, user_id: userId })
    .select()
    .single();
  if (error) throw new Error(error.message);
  return data as PaycheckCycle;
}

export async function updatePaycheckCycle(id: string, updates: Partial<PaycheckCycle>): Promise<PaycheckCycle> {
  const userId = await getUserId();
  console.log('[API] updatePaycheckCycle:', id, updates);
  const { data, error } = await supabase
    .from('paycheck_cycles')
    .update(updates)
    .eq('id', id)
    .eq('user_id', userId)
    .select()
    .single();
  if (error) throw new Error(error.message);
  return data as PaycheckCycle;
}

export async function recalculateCycle(cycleId: string): Promise<PaycheckCycle> {
  const userId = await getUserId();
  console.log('[API] recalculateCycle:', cycleId);

  // Fetch cycle, budget, unpaid bills, and expenses in parallel
  const [cycleRes, budgetRes, billsRes, expensesRes] = await Promise.all([
    supabase.from('paycheck_cycles').select('*').eq('id', cycleId).eq('user_id', userId).single(),
    supabase.from('budgets').select('*').eq('user_id', userId).single(),
    supabase.from('bills').select('*').eq('user_id', userId).eq('is_paid', false),
    supabase.from('manual_expenses').select('*').eq('paycheck_cycle_id', cycleId).eq('user_id', userId),
  ]);

  if (cycleRes.error) throw new Error(cycleRes.error.message);
  const cycle = cycleRes.data as PaycheckCycle;
  const budget = budgetRes.data as Budget | null;
  const unpaidBills = (billsRes.data ?? []) as Bill[];
  const expenses = (expensesRes.data ?? []) as ManualExpense[];

  const totalBills = unpaidBills.reduce((sum, b) => sum + Number(b.amount), 0);
  const totalExpenses = expenses.reduce((sum, e) => sum + Number(e.amount), 0);
  const food = budget ? Number(budget.food_budget) : 0;
  const gas = budget ? Number(budget.gas_budget) : 0;
  const buf = budget ? Number(budget.spending_buffer) : 0;
  const sav = budget ? Number(budget.savings_goal) : 0;
  const pocket = Number(cycle.pocket_amount);

  const newSafe = Math.max(0, Number(cycle.income_amount) - totalBills - food - gas - buf - sav - totalExpenses - pocket);
  console.log('[API] recalculateCycle newSafe:', newSafe);

  const { data, error } = await supabase
    .from('paycheck_cycles')
    .update({ safe_to_spend_current: newSafe })
    .eq('id', cycleId)
    .eq('user_id', userId)
    .select()
    .single();
  if (error) throw new Error(error.message);
  return data as PaycheckCycle;
}

// ─── Expenses ─────────────────────────────────────────────────────────────────

export async function listExpenses(cycleId?: string): Promise<ManualExpense[]> {
  const userId = await getUserId();
  console.log('[API] listExpenses cycleId:', cycleId);
  let query = supabase
    .from('manual_expenses')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false });
  if (cycleId) query = query.eq('paycheck_cycle_id', cycleId);
  const { data, error } = await query;
  if (error) throw new Error(error.message);
  return (data ?? []) as ManualExpense[];
}

export async function createExpense(input: Partial<ManualExpense>): Promise<ManualExpense> {
  const userId = await getUserId();
  console.log('[API] createExpense:', input);
  const { data, error } = await supabase
    .from('manual_expenses')
    .insert({ ...input, user_id: userId })
    .select()
    .single();
  if (error) throw new Error(error.message);
  return data as ManualExpense;
}

export async function deleteExpense(id: string): Promise<void> {
  const userId = await getUserId();
  console.log('[API] deleteExpense:', id);
  const { error } = await supabase
    .from('manual_expenses')
    .delete()
    .eq('id', id)
    .eq('user_id', userId);
  if (error) throw new Error(error.message);
}

// ─── Savings ──────────────────────────────────────────────────────────────────

export async function listSavings(): Promise<SavingsHistory[]> {
  const userId = await getUserId();
  console.log('[API] listSavings');
  const { data, error } = await supabase
    .from('savings_history')
    .select('*')
    .eq('user_id', userId)
    .order('date', { ascending: false });
  if (error) throw new Error(error.message);
  return (data ?? []) as SavingsHistory[];
}

export async function createSavingsEntry(input: Partial<SavingsHistory>): Promise<SavingsHistory> {
  const userId = await getUserId();
  console.log('[API] createSavingsEntry:', input);
  const { data, error } = await supabase
    .from('savings_history')
    .insert({ ...input, user_id: userId })
    .select()
    .single();
  if (error) throw new Error(error.message);
  return data as SavingsHistory;
}

// ─── Home Data (aggregated) ───────────────────────────────────────────────────

export async function getHomeData(): Promise<HomeData> {
  const userId = await getUserId();
  console.log('[API] getHomeData for user:', userId);

  const [profileRes, cycleRes, billsRes] = await Promise.all([
    supabase.from('users').select('*').eq('id', userId).single(),
    supabase.from('paycheck_cycles').select('*').eq('user_id', userId).eq('is_complete', false).order('created_at', { ascending: false }).limit(1),
    supabase.from('bills').select('*').eq('user_id', userId).order('due_day', { ascending: true }),
  ]);

  if (profileRes.error) throw new Error(profileRes.error.message);

  const profile = profileRes.data as UserProfile;
  const cycle = (cycleRes.data?.[0] ?? null) as PaycheckCycle | null;
  const bills = (billsRes.data ?? []) as Bill[];

  // Fetch expenses for current cycle
  let expenses: ManualExpense[] = [];
  if (cycle) {
    const { data: expData } = await supabase
      .from('manual_expenses')
      .select('*')
      .eq('user_id', userId)
      .eq('paycheck_cycle_id', cycle.id)
      .order('created_at', { ascending: false });
    expenses = (expData ?? []) as ManualExpense[];
  }

  // Upcoming bills: unpaid bills whose due_day is within the next 7 days
  const today = new Date();
  const upcoming = bills.filter((b) => {
    if (b.is_paid) return false;
    const dueThisMonth = new Date(today.getFullYear(), today.getMonth(), b.due_day);
    const daysUntil = Math.ceil((dueThisMonth.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
    return daysUntil >= 0 && daysUntil <= 7;
  });

  console.log('[API] getHomeData — cycle:', cycle?.id ?? 'none', 'bills:', bills.length, 'expenses:', expenses.length);
  return { profile, current_cycle: cycle, bills, upcoming_bills: upcoming, expenses };
}

// ─── Cycle Reset (simplified) ─────────────────────────────────────────────────

export async function checkCycleReset(): Promise<{ reset: boolean; new_cycle?: PaycheckCycle }> {
  // Simplified: full cycle reset logic runs in onboarding step 6
  return { reset: false };
}

// ─── Push Token ───────────────────────────────────────────────────────────────

export async function registerPushToken(token: string): Promise<{ success: boolean }> {
  console.log('[API] registerPushToken');
  try {
    const userId = await getUserId();
    await supabase.from('users').update({ expo_push_token: token }).eq('id', userId);
    return { success: true };
  } catch {
    return { success: false };
  }
}

// ─── Plaid stubs (Plus feature — not yet implemented with Supabase) ───────────

export async function getPlaidLinkToken(): Promise<{ link_token: string }> {
  throw new Error('Plaid not configured');
}

export async function exchangePlaidToken(_data: { public_token: string; institution_name: string }): Promise<{ success: boolean; institution_name: string }> {
  throw new Error('Plaid not configured');
}

export async function triggerPlaidSync(): Promise<{ synced: number; processed: number }> {
  throw new Error('Plaid not configured');
}

export async function getPlaidStatus(): Promise<PlaidStatus> {
  return { connected: false, institution_name: null, last_synced: null };
}

export async function disconnectPlaid(): Promise<{ success: boolean }> {
  return { success: false };
}

export async function getBillSuggestions(): Promise<BillSuggestion[]> {
  return [];
}

export async function confirmBillSuggestion(_id: string): Promise<{ success: boolean; bill: Bill }> {
  throw new Error('Not implemented');
}

export async function dismissBillSuggestion(_id: string): Promise<{ success: boolean }> {
  return { success: true };
}

// ─── Legacy exports (kept for compatibility) ──────────────────────────────────
export const BACKEND_URL = '';
export const isBackendConfigured = () => false;
export const apiGet = async <T>(_endpoint: string): Promise<T> => { throw new Error('Use Supabase directly'); };
export const apiPost = async <T>(_endpoint: string, _data: unknown): Promise<T> => { throw new Error('Use Supabase directly'); };
export const apiPut = async <T>(_endpoint: string, _data: unknown): Promise<T> => { throw new Error('Use Supabase directly'); };
