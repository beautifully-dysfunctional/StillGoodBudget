import type { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import type { App } from '../index.js';
import { eq } from 'drizzle-orm';
import * as schema from '../db/schema/schema.js';
import { getAuthenticatedUserId } from '../helpers.js';

interface CreateIncomeSourceBody {
  name: string;
  amount: number;
  frequency: string;
  next_pay_date: string;
  source_type: string;
}

interface UpdateIncomeSourceBody {
  name?: string;
  amount?: number;
  frequency?: string;
  next_pay_date?: string;
  source_type?: string;
}

const validFrequencies = ['weekly', 'biweekly', 'monthly', '1st_and_15th', 'custom'];
const validSourceTypes = ['paycheck', 'side_job', 'child_support', 'disability', 'commission'];

export function registerIncomeSourcesRoutes(app: App, fastify: FastifyInstance) {
  fastify.get(
    '/api/income-sources',
    {
      schema: {
        description: 'Get all income sources for user',
        tags: ['income-sources'],
        response: {
          200: {
            type: 'object',
            properties: {
              income_sources: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    id: { type: 'string', format: 'uuid' },
                    user_id: { type: 'string' },
                    name: { type: 'string' },
                    amount: { type: 'string' },
                    frequency: { type: 'string' },
                    next_pay_date: { type: 'string' },
                    source_type: { type: 'string' },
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
      app.logger.info({ path: '/api/income-sources' }, 'Getting income sources');

      const userId = await getAuthenticatedUserId(request, reply, app);
      if (!userId) return;

      const sources = await app.db
        .select()
        .from(schema.income_sources)
        .where(eq(schema.income_sources.user_id, userId))
        .orderBy(schema.income_sources.created_at);

      app.logger.info({ userId, count: sources.length }, 'Income sources retrieved');
      return { income_sources: sources };
    }
  );

  fastify.post(
    '/api/income-sources',
    {
      schema: {
        description: 'Create a new income source',
        tags: ['income-sources'],
        body: {
          type: 'object',
          required: ['name', 'amount', 'frequency', 'next_pay_date', 'source_type'],
          properties: {
            name: { type: 'string' },
            amount: { type: 'number' },
            frequency: {
              type: 'string',
              enum: ['weekly', 'biweekly', 'monthly', '1st_and_15th', 'custom'],
            },
            next_pay_date: { type: 'string' },
            source_type: {
              type: 'string',
              enum: ['paycheck', 'side_job', 'child_support', 'disability', 'commission'],
            },
          },
        },
        response: {
          201: {
            type: 'object',
            properties: {
              id: { type: 'string', format: 'uuid' },
              user_id: { type: 'string' },
              name: { type: 'string' },
              amount: { type: 'string' },
              frequency: { type: 'string' },
              next_pay_date: { type: 'string' },
              source_type: { type: 'string' },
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
      request: FastifyRequest<{ Body: CreateIncomeSourceBody }>,
      reply: FastifyReply
    ) => {
      app.logger.info({ body: request.body }, 'Creating income source');

      const userId = await getAuthenticatedUserId(request, reply, app);
      if (!userId) return;

      const { name, amount, frequency, next_pay_date, source_type } = request.body;

      if (!validFrequencies.includes(frequency)) {
        reply.status(400).send({ error: 'Invalid frequency' });
        return;
      }

      if (!validSourceTypes.includes(source_type)) {
        reply.status(400).send({ error: 'Invalid source type' });
        return;
      }

      const [created] = await app.db
        .insert(schema.income_sources)
        .values({
          user_id: userId,
          name,
          amount: amount.toString(),
          frequency: frequency as any,
          next_pay_date,
          source_type: source_type as any,
        })
        .returning();

      app.logger.info({ incomeSourceId: created.id }, 'Income source created');
      return reply.code(201).send(created);
    }
  );

  fastify.put(
    '/api/income-sources/:id',
    {
      schema: {
        description: 'Update an income source',
        tags: ['income-sources'],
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
            name: { type: 'string' },
            amount: { type: 'number' },
            frequency: {
              type: 'string',
              enum: ['weekly', 'biweekly', 'monthly', '1st_and_15th', 'custom'],
            },
            next_pay_date: { type: 'string' },
            source_type: {
              type: 'string',
              enum: ['paycheck', 'side_job', 'child_support', 'disability', 'commission'],
            },
          },
        },
        response: {
          200: {
            type: 'object',
            properties: {
              id: { type: 'string', format: 'uuid' },
              user_id: { type: 'string' },
              name: { type: 'string' },
              amount: { type: 'string' },
              frequency: { type: 'string' },
              next_pay_date: { type: 'string' },
              source_type: { type: 'string' },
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
      request: FastifyRequest<{ Params: { id: string }; Body: UpdateIncomeSourceBody }>,
      reply: FastifyReply
    ) => {
      app.logger.info({ incomeSourceId: request.params.id }, 'Updating income source');

      const userId = await getAuthenticatedUserId(request, reply, app);
      if (!userId) return;

      const { id } = request.params;

      const existing = await app.db
        .select()
        .from(schema.income_sources)
        .where(eq(schema.income_sources.id, id))
        .limit(1);

      if (existing.length === 0 || existing[0].user_id !== userId) {
        reply.status(404).send({ error: 'Not found' });
        return;
      }

      const updateData: any = { ...request.body };
      if (updateData.amount !== undefined) {
        updateData.amount = updateData.amount.toString();
      }
      if (updateData.frequency && !validFrequencies.includes(updateData.frequency)) {
        reply.status(400).send({ error: 'Invalid frequency' });
        return;
      }
      if (updateData.source_type && !validSourceTypes.includes(updateData.source_type)) {
        reply.status(400).send({ error: 'Invalid source type' });
        return;
      }

      await app.db
        .update(schema.income_sources)
        .set(updateData)
        .where(eq(schema.income_sources.id, id));

      const [updated] = await app.db
        .select()
        .from(schema.income_sources)
        .where(eq(schema.income_sources.id, id));

      app.logger.info({ incomeSourceId: id }, 'Income source updated');
      return updated;
    }
  );

  fastify.delete(
    '/api/income-sources/:id',
    {
      schema: {
        description: 'Delete an income source',
        tags: ['income-sources'],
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
      app.logger.info({ incomeSourceId: request.params.id }, 'Deleting income source');

      const userId = await getAuthenticatedUserId(request, reply, app);
      if (!userId) return;

      const { id } = request.params;

      const existing = await app.db
        .select()
        .from(schema.income_sources)
        .where(eq(schema.income_sources.id, id))
        .limit(1);

      if (existing.length === 0 || existing[0].user_id !== userId) {
        reply.status(404).send({ error: 'Not found' });
        return;
      }

      await app.db.delete(schema.income_sources).where(eq(schema.income_sources.id, id));

      app.logger.info({ incomeSourceId: id }, 'Income source deleted');
      return { success: true };
    }
  );
}
