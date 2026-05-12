export interface UserProfile {
  id: string;
  email: string;
  timezone: string;
  notification_time: string;
  is_plus: boolean;
  revenuecat_id: string | null;
  onboarding_complete: boolean;
  expo_push_token: string | null;
  created_at: string;
}

export interface IncomeSource {
  id: string;
  user_id: string;
  name: string;
  amount: number;
  frequency: 'weekly' | 'biweekly' | 'monthly' | '1st_and_15th' | 'custom';
  next_pay_date: string;
  source_type: 'paycheck' | 'side_job' | 'child_support' | 'disability' | 'commission';
  created_at: string;
}

export interface Budget {
  id: string;
  user_id: string;
  food_budget: number;
  gas_budget: number;
  spending_buffer: number;
  savings_goal: number;
}

export interface Bill {
  id: string;
  user_id: string;
  name: string;
  amount: number;
  due_day: number;
  is_paid: boolean;
  is_auto_pay: boolean;
  created_at: string;
}

export interface PaycheckCycle {
  id: string;
  user_id: string;
  start_date: string;
  end_date: string;
  income_amount: number;
  safe_to_spend_start: number;
  safe_to_spend_current: number;
  pocket_amount: number;
  savings_contributed: number;
  is_complete: boolean;
  created_at: string;
}

export interface ManualExpense {
  id: string;
  user_id: string;
  amount: number;
  note: string | null;
  paycheck_cycle_id: string;
  created_at: string;
}

export interface SavingsHistory {
  id: string;
  user_id: string;
  cycle_id: string;
  amount_saved: number;
  date: string;
  created_at: string;
}

export interface HomeData {
  profile: UserProfile;
  current_cycle: PaycheckCycle | null;
  bills: Bill[];
  upcoming_bills: Bill[];
  expenses: ManualExpense[];
}

export interface BillSuggestion {
  id: string;
  user_id: string;
  merchant_name: string;
  amount: number;
  estimated_due_day: number | null;
  occurrence_count: number;
  is_dismissed: boolean;
  created_at: string;
}

export interface PlaidStatus {
  connected: boolean;
  institution_name: string | null;
  last_synced: string | null;
}
