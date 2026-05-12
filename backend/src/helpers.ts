import type { FastifyRequest, FastifyReply } from 'fastify';
import type { App } from './index.js';
import { eq, sum } from 'drizzle-orm';
import * as schema from './db/schema/schema.js';

export async function getAuthenticatedUserId(
  request: FastifyRequest,
  reply: FastifyReply,
  app: App
): Promise<string | null> {
  const authHeader = request.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    reply.status(401).send({ error: 'Unauthorized' });
    return null;
  }

  const token = authHeader.substring(7);
  try {
    const headers = new Headers();
    headers.set('Authorization', `Bearer ${token}`);
    const session = await app.auth.api.getSession({ headers });

    if (!session || !session.user) {
      reply.status(401).send({ error: 'Unauthorized' });
      return null;
    }

    return session.user.id;
  } catch (error) {
    app.logger.error({ err: error }, 'Failed to authenticate user');
    reply.status(401).send({ error: 'Unauthorized' });
    return null;
  }
}

export async function recalculateSafeToSpend(
  app: App,
  userId: string,
  cycleId: string,
  incomeAmount: number
): Promise<number> {
  // Get all bills for the user
  const userBills = await app.db
    .select()
    .from(schema.bills)
    .where(eq(schema.bills.user_id, userId));

  const billsTotal = userBills.reduce((acc, bill) => {
    return acc + parseFloat(bill.amount);
  }, 0);

  // Get budget (use defaults if not found)
  const budget = await app.db
    .select()
    .from(schema.budgets)
    .where(eq(schema.budgets.user_id, userId))
    .limit(1);

  const foodBudget = budget.length > 0 ? parseFloat(budget[0].food_budget) : 150;
  const gasBudget = budget.length > 0 ? parseFloat(budget[0].gas_budget) : 80;
  const spendingBuffer =
    budget.length > 0 ? parseFloat(budget[0].spending_buffer) : 50;
  const savingsGoal =
    budget.length > 0 ? parseFloat(budget[0].savings_goal) : 0;

  // Get manual expenses for this cycle
  const expenses = await app.db
    .select()
    .from(schema.manual_expenses)
    .where(eq(schema.manual_expenses.paycheck_cycle_id, cycleId));

  const expensesTotal = expenses.reduce((acc, expense) => {
    return acc + parseFloat(expense.amount);
  }, 0);

  const safeToSpend =
    incomeAmount -
    billsTotal -
    foodBudget -
    gasBudget -
    spendingBuffer -
    savingsGoal -
    expensesTotal;

  return Math.max(0, Math.floor(safeToSpend));
}
