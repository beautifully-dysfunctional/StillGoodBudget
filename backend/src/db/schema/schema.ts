import {
  pgTable,
  uuid,
  text,
  timestamp,
  numeric,
  integer,
  boolean,
  date,
  pgEnum,
} from 'drizzle-orm/pg-core';
import { user } from './auth-schema.js';

export const incomeFrequencyEnum = pgEnum('income_frequency', [
  'weekly',
  'biweekly',
  'monthly',
  '1st_and_15th',
  'custom',
]);

export const sourceTypeEnum = pgEnum('source_type', [
  'paycheck',
  'side_job',
  'child_support',
  'disability',
  'commission',
]);

export const users = pgTable('users', {
  id: text('id').primaryKey().references(() => user.id, { onDelete: 'cascade' }),
  email: text('email').notNull(),
  timezone: text('timezone').default('America/Chicago').notNull(),
  notification_time: text('notification_time').default('09:00').notNull(),
  is_plus: boolean('is_plus').default(false).notNull(),
  revenuecat_id: text('revenuecat_id'),
  onboarding_complete: boolean('onboarding_complete').default(false).notNull(),
  expo_push_token: text('expo_push_token'),
  created_at: timestamp('created_at', { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const income_sources = pgTable('income_sources', {
  id: uuid('id').primaryKey().defaultRandom(),
  user_id: text('user_id')
    .notNull()
    .references(() => user.id, { onDelete: 'cascade' }),
  name: text('name').notNull(),
  amount: numeric('amount').notNull(),
  frequency: incomeFrequencyEnum('frequency').notNull(),
  next_pay_date: date('next_pay_date').notNull(),
  source_type: sourceTypeEnum('source_type').notNull(),
  created_at: timestamp('created_at', { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const budgets = pgTable('budgets', {
  id: uuid('id').primaryKey().defaultRandom(),
  user_id: text('user_id')
    .notNull()
    .unique()
    .references(() => user.id, { onDelete: 'cascade' }),
  food_budget: numeric('food_budget').default('150').notNull(),
  gas_budget: numeric('gas_budget').default('80').notNull(),
  spending_buffer: numeric('spending_buffer').default('50').notNull(),
  savings_goal: numeric('savings_goal').default('0').notNull(),
});

export const bills = pgTable('bills', {
  id: uuid('id').primaryKey().defaultRandom(),
  user_id: text('user_id')
    .notNull()
    .references(() => user.id, { onDelete: 'cascade' }),
  name: text('name').notNull(),
  amount: numeric('amount').notNull(),
  due_day: integer('due_day').notNull(),
  is_paid: boolean('is_paid').default(false).notNull(),
  is_auto_pay: boolean('is_auto_pay').default(false).notNull(),
  created_at: timestamp('created_at', { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const paycheck_cycles = pgTable('paycheck_cycles', {
  id: uuid('id').primaryKey().defaultRandom(),
  user_id: text('user_id')
    .notNull()
    .references(() => user.id, { onDelete: 'cascade' }),
  start_date: date('start_date').notNull(),
  end_date: date('end_date').notNull(),
  income_amount: numeric('income_amount').notNull(),
  safe_to_spend_start: numeric('safe_to_spend_start').notNull(),
  safe_to_spend_current: numeric('safe_to_spend_current').notNull(),
  pocket_amount: numeric('pocket_amount').default('0').notNull(),
  savings_contributed: numeric('savings_contributed').default('0').notNull(),
  is_complete: boolean('is_complete').default(false).notNull(),
  created_at: timestamp('created_at', { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const manual_expenses = pgTable('manual_expenses', {
  id: uuid('id').primaryKey().defaultRandom(),
  user_id: text('user_id')
    .notNull()
    .references(() => user.id, { onDelete: 'cascade' }),
  amount: numeric('amount').notNull(),
  note: text('note'),
  paycheck_cycle_id: uuid('paycheck_cycle_id')
    .notNull()
    .references(() => paycheck_cycles.id, { onDelete: 'cascade' }),
  created_at: timestamp('created_at', { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const savings_history = pgTable('savings_history', {
  id: uuid('id').primaryKey().defaultRandom(),
  user_id: text('user_id')
    .notNull()
    .references(() => user.id, { onDelete: 'cascade' }),
  cycle_id: uuid('cycle_id')
    .notNull()
    .references(() => paycheck_cycles.id, { onDelete: 'cascade' }),
  amount_saved: numeric('amount_saved').notNull(),
  date: date('date').notNull(),
  created_at: timestamp('created_at', { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const plaid_connections = pgTable('plaid_connections', {
  id: uuid('id').primaryKey().defaultRandom(),
  user_id: text('user_id')
    .notNull()
    .references(() => user.id, { onDelete: 'cascade' }),
  access_token: text('access_token').notNull(),
  institution_name: text('institution_name').notNull(),
  last_synced: timestamp('last_synced', { withTimezone: true }),
  created_at: timestamp('created_at', { withTimezone: true })
    .defaultNow()
    .notNull(),
});
