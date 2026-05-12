import type { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import type { App } from '../index.js';
import { eq, and, desc } from 'drizzle-orm';
import * as schema from '../db/schema/schema.js';
import { getAuthenticatedUserId, recalculateSafeToSpend } from '../helpers.js';

export function registerHomeRoute(app: App, fastify: FastifyInstance) {
  fastify.get(
    '/api/home',
    {
      schema: {
        description: 'Get home dashboard data',
        tags: ['home'],
        response: {
          200: {
            type: 'object',
            properties: {
              profile: {
                type: 'object',
                properties: {
                  id: { type: 'string' },
                  email: { type: 'string' },
                  timezone: { type: 'string' },
                  notification_time: { type: 'string' },
                  is_plus: { type: 'boolean' },
                  revenuecat_id: { type: ['string', 'null'] },
                  onboarding_complete: { type: 'boolean' },
                  expo_push_token: { type: ['string', 'null'] },
                  created_at: { type: 'string', format: 'date-time' },
                },
              },
              current_cycle: {
                oneOf: [
                  {
                    type: 'object',
                    properties: {
                      id: { type: 'string', format: 'uuid' },
                      user_id: { type: 'string' },
                      start_date: { type: 'string' },
                      end_date: { type: 'string' },
                      income_amount: { type: 'string' },
                      safe_to_spend_start: { type: 'string' },
                      safe_to_spend_current: { type: 'string' },
                      pocket_amount: { type: 'string' },
                      savings_contributed: { type: 'string' },
                      is_complete: { type: 'boolean' },
                      created_at: { type: 'string', format: 'date-time' },
                    },
                  },
                  { type: 'null' },
                ],
              },
              bills: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    id: { type: 'string', format: 'uuid' },
                    user_id: { type: 'string' },
                    name: { type: 'string' },
                    amount: { type: 'string' },
                    due_day: { type: 'integer' },
                    is_paid: { type: 'boolean' },
                    is_auto_pay: { type: 'boolean' },
                    created_at: { type: 'string', format: 'date-time' },
                  },
                },
              },
              upcoming_bills: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    id: { type: 'string', format: 'uuid' },
                    user_id: { type: 'string' },
                    name: { type: 'string' },
                    amount: { type: 'string' },
                    due_day: { type: 'integer' },
                    is_paid: { type: 'boolean' },
                    is_auto_pay: { type: 'boolean' },
                    created_at: { type: 'string', format: 'date-time' },
                  },
                },
              },
              expenses: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    id: { type: 'string', format: 'uuid' },
                    user_id: { type: 'string' },
                    amount: { type: 'string' },
                    note: { type: ['string', 'null'] },
                    paycheck_cycle_id: { type: 'string', format: 'uuid' },
                    created_at: { type: 'string', format: 'date-time' },
                  },
                },
              },
            },
          },
          401: {
            type: 'object',
            properties: {
              error: { type: 'string' },
            },
          },
        },
      },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      app.logger.info({ path: '/api/home' }, 'Getting home dashboard data');

      const userId = await getAuthenticatedUserId(request, reply, app);
      if (!userId) return;

      // 1. Get or create profile
      let profile = await app.db
        .select()
        .from(schema.users)
        .where(eq(schema.users.id, userId))
        .limit(1);

      if (profile.length === 0) {
        const session = await app.auth.api.getSession({
          headers: new Headers({
            Authorization: request.headers.authorization || '',
          }),
        });

        const newProfile = {
          id: userId,
          email: session?.user?.email || '',
          timezone: 'America/Chicago',
          notification_time: '09:00',
          is_plus: false,
          revenuecat_id: null,
          onboarding_complete: false,
          expo_push_token: null,
          created_at: new Date(),
        };

        await app.db.insert(schema.users).values(newProfile);
        profile = [newProfile];
      }

      // 2. Get current active cycle
      const cycleResult = await app.db
        .select()
        .from(schema.paycheck_cycles)
        .where(
          and(
            eq(schema.paycheck_cycles.user_id, userId),
            eq(schema.paycheck_cycles.is_complete, false)
          )
        )
        .orderBy(desc(schema.paycheck_cycles.created_at))
        .limit(1);

      let currentCycle = cycleResult.length > 0 ? cycleResult[0] : null;

      // 3. Recalculate safe_to_spend_current if cycle exists
      if (currentCycle) {
        const incomeAmount = parseFloat(currentCycle.income_amount);
        const updatedSafeToSpend = await recalculateSafeToSpend(
          app,
          userId,
          currentCycle.id,
          incomeAmount
        );

        await app.db
          .update(schema.paycheck_cycles)
          .set({ safe_to_spend_current: updatedSafeToSpend.toString() })
          .where(eq(schema.paycheck_cycles.id, currentCycle.id));

        const updated = await app.db
          .select()
          .from(schema.paycheck_cycles)
          .where(eq(schema.paycheck_cycles.id, currentCycle.id))
          .limit(1);

        currentCycle = updated[0];
      }

      // 4. Get all bills
      const bills = await app.db
        .select()
        .from(schema.bills)
        .where(eq(schema.bills.user_id, userId))
        .orderBy(schema.bills.due_day);

      // 5. Calculate upcoming bills
      const today = new Date();
      const todayDay = today.getDate();
      const upcomingBills = bills.filter((bill) => {
        if (bill.is_paid) return false;

        const dueDay = bill.due_day;

        // Check if due_day is within next 5 days
        if (dueDay >= todayDay && dueDay <= todayDay + 5) {
          return true;
        }

        // Handle month wrap
        if (todayDay + 5 > 31) {
          const wrappedDay = todayDay + 5 - 31;
          if (dueDay <= wrappedDay) {
            return true;
          }
        }

        return false;
      });

      // 6. Get expenses for current cycle
      let expenses: any[] = [];
      if (currentCycle) {
        expenses = await app.db
          .select()
          .from(schema.manual_expenses)
          .where(
            and(
              eq(schema.manual_expenses.user_id, userId),
              eq(schema.manual_expenses.paycheck_cycle_id, currentCycle.id)
            )
          )
          .orderBy(schema.manual_expenses.created_at);
      }

      app.logger.info(
        { userId, cycleId: currentCycle?.id },
        'Home dashboard data retrieved'
      );

      return {
        profile: profile[0],
        current_cycle: currentCycle,
        bills,
        upcoming_bills: upcomingBills,
        expenses,
      };
    }
  );
}
