import type { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import type { App } from '../index.js';
import { eq, and, desc } from 'drizzle-orm';
import * as schema from '../db/schema/schema.js';
import { getAuthenticatedUserId, recalculateSafeToSpend } from '../helpers.js';

interface CreateCycleBody {
  start_date: string;
  end_date: string;
  income_amount: number;
  safe_to_spend_start: number;
  safe_to_spend_current: number;
}

interface UpdateCycleBody {
  pocket_amount?: number;
  savings_contributed?: number;
  is_complete?: boolean;
}

export function registerPaycheckCyclesRoutes(app: App, fastify: FastifyInstance) {
  fastify.get(
    '/api/paycheck-cycles/current',
    {
      schema: {
        description: 'Get current active paycheck cycle',
        tags: ['paycheck-cycles'],
        response: {
          200: {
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
    async (request: FastifyRequest, reply: FastifyReply) => {
      app.logger.info({ path: '/api/paycheck-cycles/current' }, 'Getting current cycle');

      const userId = await getAuthenticatedUserId(request, reply, app);
      if (!userId) return;

      const cycle = await app.db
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

      if (cycle.length === 0) {
        reply.status(404).send({ error: 'No active cycle' });
        return;
      }

      const currentCycle = cycle[0];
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

      app.logger.info({ cycleId: currentCycle.id }, 'Current cycle retrieved');
      return updated[0];
    }
  );

  fastify.post(
    '/api/paycheck-cycles',
    {
      schema: {
        description: 'Create a new paycheck cycle',
        tags: ['paycheck-cycles'],
        body: {
          type: 'object',
          required: ['start_date', 'end_date', 'income_amount', 'safe_to_spend_start', 'safe_to_spend_current'],
          properties: {
            start_date: { type: 'string' },
            end_date: { type: 'string' },
            income_amount: { type: 'number' },
            safe_to_spend_start: { type: 'number' },
            safe_to_spend_current: { type: 'number' },
          },
        },
        response: {
          201: {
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
      request: FastifyRequest<{ Body: CreateCycleBody }>,
      reply: FastifyReply
    ) => {
      app.logger.info({ body: request.body }, 'Creating paycheck cycle');

      const userId = await getAuthenticatedUserId(request, reply, app);
      if (!userId) return;

      const { start_date, end_date, income_amount, safe_to_spend_start, safe_to_spend_current } = request.body;

      const [created] = await app.db
        .insert(schema.paycheck_cycles)
        .values({
          user_id: userId,
          start_date,
          end_date,
          income_amount: income_amount.toString(),
          safe_to_spend_start: safe_to_spend_start.toString(),
          safe_to_spend_current: safe_to_spend_current.toString(),
        })
        .returning();

      app.logger.info({ cycleId: created.id }, 'Paycheck cycle created');
      reply.status(201);
      return created;
    }
  );

  fastify.put(
    '/api/paycheck-cycles/:id',
    {
      schema: {
        description: 'Update a paycheck cycle',
        tags: ['paycheck-cycles'],
        params: {
          type: 'object',
          required: ['id'],
          properties: {
            id: { type: 'string', format: 'uuid' },
          },
        },
        body: {
          type: 'object',
          properties: {
            pocket_amount: { type: 'number' },
            savings_contributed: { type: 'number' },
            is_complete: { type: 'boolean' },
          },
        },
        response: {
          200: {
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
    async (
      request: FastifyRequest<{ Params: { id: string }; Body: UpdateCycleBody }>,
      reply: FastifyReply
    ) => {
      app.logger.info({ cycleId: request.params.id }, 'Updating paycheck cycle');

      const userId = await getAuthenticatedUserId(request, reply, app);
      if (!userId) return;

      const { id } = request.params;

      const existing = await app.db
        .select()
        .from(schema.paycheck_cycles)
        .where(eq(schema.paycheck_cycles.id, id))
        .limit(1);

      if (existing.length === 0 || existing[0].user_id !== userId) {
        reply.status(404).send({ error: 'Not found' });
        return;
      }

      const updateData: any = { ...request.body };
      if (updateData.pocket_amount !== undefined) {
        updateData.pocket_amount = updateData.pocket_amount.toString();
      }
      if (updateData.savings_contributed !== undefined) {
        updateData.savings_contributed = updateData.savings_contributed.toString();
      }

      await app.db
        .update(schema.paycheck_cycles)
        .set(updateData)
        .where(eq(schema.paycheck_cycles.id, id));

      const [updated] = await app.db
        .select()
        .from(schema.paycheck_cycles)
        .where(eq(schema.paycheck_cycles.id, id));

      app.logger.info({ cycleId: id }, 'Paycheck cycle updated');
      return updated;
    }
  );

  fastify.post(
    '/api/paycheck-cycles/:id/recalculate',
    {
      schema: {
        description: 'Recalculate safe to spend for a cycle',
        tags: ['paycheck-cycles'],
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
      app.logger.info({ cycleId: request.params.id }, 'Recalculating cycle safe to spend');

      const userId = await getAuthenticatedUserId(request, reply, app);
      if (!userId) return;

      const { id } = request.params;

      const existing = await app.db
        .select()
        .from(schema.paycheck_cycles)
        .where(eq(schema.paycheck_cycles.id, id))
        .limit(1);

      if (existing.length === 0 || existing[0].user_id !== userId) {
        reply.status(404).send({ error: 'Not found' });
        return;
      }

      const cycle = existing[0];
      const incomeAmount = parseFloat(cycle.income_amount);
      const safeToSpend = await recalculateSafeToSpend(app, userId, id, incomeAmount);

      await app.db
        .update(schema.paycheck_cycles)
        .set({ safe_to_spend_current: safeToSpend.toString() })
        .where(eq(schema.paycheck_cycles.id, id));

      const [updated] = await app.db
        .select()
        .from(schema.paycheck_cycles)
        .where(eq(schema.paycheck_cycles.id, id));

      app.logger.info({ cycleId: id, safeToSpend }, 'Cycle recalculated');
      return updated;
    }
  );
}
