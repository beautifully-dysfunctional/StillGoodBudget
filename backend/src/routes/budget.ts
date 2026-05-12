import type { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import type { App } from '../index.js';
import { eq } from 'drizzle-orm';
import * as schema from '../db/schema/schema.js';
import { getAuthenticatedUserId } from '../helpers.js';

interface UpdateBudgetBody {
  food_budget?: number;
  gas_budget?: number;
  spending_buffer?: number;
  savings_goal?: number;
}

export function registerBudgetRoutes(app: App, fastify: FastifyInstance) {
  fastify.get(
    '/api/budget',
    {
      schema: {
        description: 'Get user budget',
        tags: ['budget'],
        response: {
          200: {
            type: 'object',
            properties: {
              id: { type: 'string', format: 'uuid' },
              user_id: { type: 'string' },
              food_budget: { type: 'string' },
              gas_budget: { type: 'string' },
              spending_buffer: { type: 'string' },
              savings_goal: { type: 'string' },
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
      app.logger.info({ path: '/api/budget' }, 'Getting budget');

      const userId = await getAuthenticatedUserId(request, reply, app);
      if (!userId) return;

      const budget = await app.db
        .select()
        .from(schema.budgets)
        .where(eq(schema.budgets.user_id, userId))
        .limit(1);

      if (budget.length > 0) {
        app.logger.info({ userId }, 'Budget retrieved');
        return budget[0];
      }

      // Create default budget
      const newBudget = {
        id: crypto.randomUUID(),
        user_id: userId,
        food_budget: '150',
        gas_budget: '80',
        spending_buffer: '50',
        savings_goal: '0',
      };

      await app.db.insert(schema.budgets).values(newBudget);
      app.logger.info({ userId }, 'Default budget created');

      return newBudget;
    }
  );

  fastify.put(
    '/api/budget',
    {
      schema: {
        description: 'Update user budget',
        tags: ['budget'],
        body: {
          type: 'object',
          properties: {
            food_budget: { type: 'number' },
            gas_budget: { type: 'number' },
            spending_buffer: { type: 'number' },
            savings_goal: { type: 'number' },
          },
        },
        response: {
          200: {
            type: 'object',
            properties: {
              id: { type: 'string', format: 'uuid' },
              user_id: { type: 'string' },
              food_budget: { type: 'string' },
              gas_budget: { type: 'string' },
              spending_buffer: { type: 'string' },
              savings_goal: { type: 'string' },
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
      request: FastifyRequest<{ Body: UpdateBudgetBody }>,
      reply: FastifyReply
    ) => {
      app.logger.info({ body: request.body }, 'Updating budget');

      const userId = await getAuthenticatedUserId(request, reply, app);
      if (!userId) return;

      const updateData: any = { ...request.body };
      if (updateData.food_budget !== undefined) {
        updateData.food_budget = updateData.food_budget.toString();
      }
      if (updateData.gas_budget !== undefined) {
        updateData.gas_budget = updateData.gas_budget.toString();
      }
      if (updateData.spending_buffer !== undefined) {
        updateData.spending_buffer = updateData.spending_buffer.toString();
      }
      if (updateData.savings_goal !== undefined) {
        updateData.savings_goal = updateData.savings_goal.toString();
      }

      const existing = await app.db
        .select()
        .from(schema.budgets)
        .where(eq(schema.budgets.user_id, userId))
        .limit(1);

      if (existing.length > 0) {
        await app.db
          .update(schema.budgets)
          .set(updateData)
          .where(eq(schema.budgets.user_id, userId));
      } else {
        const newBudget = {
          id: crypto.randomUUID(),
          user_id: userId,
          ...updateData,
        };
        await app.db.insert(schema.budgets).values(newBudget);
      }

      const updated = await app.db
        .select()
        .from(schema.budgets)
        .where(eq(schema.budgets.user_id, userId))
        .limit(1);

      app.logger.info({ userId }, 'Budget updated');
      return updated[0];
    }
  );
}
