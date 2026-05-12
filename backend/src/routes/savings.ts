import type { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import type { App } from '../index.js';
import { eq, sum } from 'drizzle-orm';
import * as schema from '../db/schema/schema.js';
import { getAuthenticatedUserId } from '../helpers.js';

interface CreateSavingsBody {
  cycle_id: string;
  amount_saved: number;
  date: string;
}

export function registerSavingsRoutes(app: App, fastify: FastifyInstance) {
  fastify.get(
    '/api/savings',
    {
      schema: {
        description: 'Get savings history for user',
        tags: ['savings'],
        response: {
          200: {
            type: 'object',
            properties: {
              savings_history: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    id: { type: 'string', format: 'uuid' },
                    user_id: { type: 'string' },
                    cycle_id: { type: 'string', format: 'uuid' },
                    amount_saved: { type: 'string' },
                    date: { type: 'string' },
                    created_at: { type: 'string', format: 'date-time' },
                  },
                },
              },
              total_saved: { type: 'number' },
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
      app.logger.info({ path: '/api/savings' }, 'Getting savings history');

      const userId = await getAuthenticatedUserId(request, reply, app);
      if (!userId) return;

      const savings = await app.db
        .select()
        .from(schema.savings_history)
        .where(eq(schema.savings_history.user_id, userId))
        .orderBy(schema.savings_history.date);

      const totalSaved = savings.reduce((acc, record) => {
        return acc + parseFloat(record.amount_saved);
      }, 0);

      app.logger.info({ userId, count: savings.length }, 'Savings history retrieved');
      return { savings_history: savings, total_saved: totalSaved };
    }
  );

  fastify.post(
    '/api/savings',
    {
      schema: {
        description: 'Create a new savings record',
        tags: ['savings'],
        body: {
          type: 'object',
          required: ['cycle_id', 'amount_saved', 'date'],
          properties: {
            cycle_id: { type: 'string', format: 'uuid' },
            amount_saved: { type: 'number' },
            date: { type: 'string' },
          },
        },
        response: {
          201: {
            type: 'object',
            properties: {
              id: { type: 'string', format: 'uuid' },
              user_id: { type: 'string' },
              cycle_id: { type: 'string', format: 'uuid' },
              amount_saved: { type: 'string' },
              date: { type: 'string' },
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
      request: FastifyRequest<{ Body: CreateSavingsBody }>,
      reply: FastifyReply
    ) => {
      app.logger.info({ body: request.body }, 'Creating savings record');

      const userId = await getAuthenticatedUserId(request, reply, app);
      if (!userId) return;

      const { cycle_id, amount_saved, date } = request.body;

      // Verify cycle belongs to user
      const cycle = await app.db
        .select()
        .from(schema.paycheck_cycles)
        .where(eq(schema.paycheck_cycles.id, cycle_id))
        .limit(1);

      if (cycle.length === 0 || cycle[0].user_id !== userId) {
        reply.status(400).send({ error: 'Invalid paycheck cycle' });
        return;
      }

      const [created] = await app.db
        .insert(schema.savings_history)
        .values({
          user_id: userId,
          cycle_id,
          amount_saved: amount_saved.toString(),
          date,
        })
        .returning();

      app.logger.info({ savingsId: created.id }, 'Savings record created');
      reply.status(201);
      return created;
    }
  );
}
