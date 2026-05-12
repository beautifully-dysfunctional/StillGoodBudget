import type { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import type { App } from '../index.js';
import { eq, and } from 'drizzle-orm';
import * as schema from '../db/schema/schema.js';
import { getAuthenticatedUserId, recalculateSafeToSpend } from '../helpers.js';

interface CreateExpenseBody {
  amount: number;
  note?: string;
  paycheck_cycle_id: string;
}

export function registerExpensesRoutes(app: App, fastify: FastifyInstance) {
  fastify.get(
    '/api/expenses',
    {
      schema: {
        description: 'Get manual expenses for user',
        tags: ['expenses'],
        querystring: {
          type: 'object',
          properties: {
            cycle_id: { type: 'string', format: 'uuid' },
          },
        },
        response: {
          200: {
            type: 'object',
            properties: {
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
    async (
      request: FastifyRequest<{ Querystring: { cycle_id?: string } }>,
      reply: FastifyReply
    ) => {
      app.logger.info(
        { cycleId: request.query.cycle_id },
        'Getting expenses'
      );

      const userId = await getAuthenticatedUserId(request, reply, app);
      if (!userId) return;

      let expenses;

      if (request.query.cycle_id) {
        expenses = await app.db
          .select()
          .from(schema.manual_expenses)
          .where(
            and(
              eq(schema.manual_expenses.user_id, userId),
              eq(schema.manual_expenses.paycheck_cycle_id, request.query.cycle_id)
            )
          )
          .orderBy(schema.manual_expenses.created_at);
      } else {
        // Get current active cycle
        const cycle = await app.db
          .select()
          .from(schema.paycheck_cycles)
          .where(
            and(
              eq(schema.paycheck_cycles.user_id, userId),
              eq(schema.paycheck_cycles.is_complete, false)
            )
          )
          .orderBy(schema.paycheck_cycles.created_at)
          .limit(1);

        if (cycle.length === 0) {
          expenses = [];
        } else {
          expenses = await app.db
            .select()
            .from(schema.manual_expenses)
            .where(
              and(
                eq(schema.manual_expenses.user_id, userId),
                eq(schema.manual_expenses.paycheck_cycle_id, cycle[0].id)
              )
            )
            .orderBy(schema.manual_expenses.created_at);
        }
      }

      app.logger.info({ userId, count: expenses.length }, 'Expenses retrieved');
      return { expenses };
    }
  );

  fastify.post(
    '/api/expenses',
    {
      schema: {
        description: 'Create a new manual expense',
        tags: ['expenses'],
        body: {
          type: 'object',
          required: ['amount', 'paycheck_cycle_id'],
          properties: {
            amount: { type: 'number' },
            note: { type: 'string' },
            paycheck_cycle_id: { type: 'string', format: 'uuid' },
          },
        },
        response: {
          201: {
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
          400: {
            type: 'object',
            properties: {
              error: { type: 'string' },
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
    async (
      request: FastifyRequest<{ Body: CreateExpenseBody }>,
      reply: FastifyReply
    ) => {
      app.logger.info({ body: request.body }, 'Creating expense');

      const userId = await getAuthenticatedUserId(request, reply, app);
      if (!userId) return;

      const { amount, note, paycheck_cycle_id } = request.body;

      // Verify cycle belongs to user
      const cycle = await app.db
        .select()
        .from(schema.paycheck_cycles)
        .where(eq(schema.paycheck_cycles.id, paycheck_cycle_id))
        .limit(1);

      if (cycle.length === 0 || cycle[0].user_id !== userId) {
        reply.status(400).send({ error: 'Invalid paycheck cycle' });
        return;
      }

      const [created] = await app.db
        .insert(schema.manual_expenses)
        .values({
          user_id: userId,
          amount: amount.toString(),
          note: note || null,
          paycheck_cycle_id,
        })
        .returning();

      // Recalculate safe to spend
      const incomeAmount = parseFloat(cycle[0].income_amount);
      const updatedSafeToSpend = await recalculateSafeToSpend(
        app,
        userId,
        paycheck_cycle_id,
        incomeAmount
      );

      await app.db
        .update(schema.paycheck_cycles)
        .set({ safe_to_spend_current: updatedSafeToSpend.toString() })
        .where(eq(schema.paycheck_cycles.id, paycheck_cycle_id));

      app.logger.info({ expenseId: created.id }, 'Expense created');
      reply.status(201);
      return created;
    }
  );

  fastify.delete(
    '/api/expenses/:id',
    {
      schema: {
        description: 'Delete a manual expense',
        tags: ['expenses'],
        params: {
          type: 'object',
          required: ['id'],
          properties: {
            id: { type: 'string', format: 'uuid' },
          },
        },
        response: {
          200: {
            type: 'object',
            properties: {
              success: { type: 'boolean' },
            },
          },
          401: {
            type: 'object',
            properties: {
              error: { type: 'string' },
            },
          },
          404: {
            type: 'object',
            properties: {
              error: { type: 'string' },
            },
          },
        },
      },
    },
    async (request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) => {
      app.logger.info({ expenseId: request.params.id }, 'Deleting expense');

      const userId = await getAuthenticatedUserId(request, reply, app);
      if (!userId) return;

      const { id } = request.params;

      const existing = await app.db
        .select()
        .from(schema.manual_expenses)
        .where(eq(schema.manual_expenses.id, id))
        .limit(1);

      if (existing.length === 0 || existing[0].user_id !== userId) {
        reply.status(404).send({ error: 'Not found' });
        return;
      }

      const expense = existing[0];
      const cycleId = expense.paycheck_cycle_id;

      await app.db.delete(schema.manual_expenses).where(eq(schema.manual_expenses.id, id));

      // Recalculate safe to spend
      const cycle = await app.db
        .select()
        .from(schema.paycheck_cycles)
        .where(eq(schema.paycheck_cycles.id, cycleId))
        .limit(1);

      if (cycle.length > 0) {
        const incomeAmount = parseFloat(cycle[0].income_amount);
        const updatedSafeToSpend = await recalculateSafeToSpend(
          app,
          userId,
          cycleId,
          incomeAmount
        );

        await app.db
          .update(schema.paycheck_cycles)
          .set({ safe_to_spend_current: updatedSafeToSpend.toString() })
          .where(eq(schema.paycheck_cycles.id, cycleId));
      }

      app.logger.info({ expenseId: id }, 'Expense deleted');
      return { success: true };
    }
  );
}
