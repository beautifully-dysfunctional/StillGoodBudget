import type { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import type { App } from '../index.js';
import { eq } from 'drizzle-orm';
import * as schema from '../db/schema/schema.js';
import { getAuthenticatedUserId } from '../helpers.js';

interface CreateBillBody {
  name: string;
  amount: number;
  due_day: number;
}

interface UpdateBillBody {
  name?: string;
  amount?: number;
  due_day?: number;
  is_paid?: boolean;
  is_auto_pay?: boolean;
}

export function registerBillsRoutes(app: App, fastify: FastifyInstance) {
  fastify.get(
    '/api/bills',
    {
      schema: {
        description: 'Get all bills for user',
        tags: ['bills'],
        response: {
          200: {
            type: 'object',
            properties: {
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
      app.logger.info({ path: '/api/bills' }, 'Getting bills');

      const userId = await getAuthenticatedUserId(request, reply, app);
      if (!userId) return;

      const bills = await app.db
        .select()
        .from(schema.bills)
        .where(eq(schema.bills.user_id, userId))
        .orderBy(schema.bills.due_day);

      app.logger.info({ userId, count: bills.length }, 'Bills retrieved');
      return { bills };
    }
  );

  fastify.post(
    '/api/bills',
    {
      schema: {
        description: 'Create a new bill',
        tags: ['bills'],
        body: {
          type: 'object',
          required: ['name', 'amount', 'due_day'],
          properties: {
            name: { type: 'string' },
            amount: { type: 'number' },
            due_day: { type: 'integer', minimum: 1, maximum: 31 },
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
              due_day: { type: 'integer' },
              is_paid: { type: 'boolean' },
              is_auto_pay: { type: 'boolean' },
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
      request: FastifyRequest<{ Body: CreateBillBody }>,
      reply: FastifyReply
    ) => {
      app.logger.info({ body: request.body }, 'Creating bill');

      const userId = await getAuthenticatedUserId(request, reply, app);
      if (!userId) return;

      const { name, amount, due_day } = request.body;

      if (due_day < 1 || due_day > 31) {
        reply.status(400).send({ error: 'due_day must be between 1 and 31' });
        return;
      }

      const [created] = await app.db
        .insert(schema.bills)
        .values({
          user_id: userId,
          name,
          amount: amount.toString(),
          due_day,
        })
        .returning();

      app.logger.info({ billId: created.id }, 'Bill created');
      return reply.code(201).send(created);
    }
  );

  fastify.put(
    '/api/bills/:id',
    {
      schema: {
        description: 'Update a bill',
        tags: ['bills'],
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
            due_day: { type: 'integer', minimum: 1, maximum: 31 },
            is_paid: { type: 'boolean' },
            is_auto_pay: { type: 'boolean' },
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
              due_day: { type: 'integer' },
              is_paid: { type: 'boolean' },
              is_auto_pay: { type: 'boolean' },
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
      request: FastifyRequest<{ Params: { id: string }; Body: UpdateBillBody }>,
      reply: FastifyReply
    ) => {
      app.logger.info({ billId: request.params.id }, 'Updating bill');

      const userId = await getAuthenticatedUserId(request, reply, app);
      if (!userId) return;

      const { id } = request.params;

      const existing = await app.db
        .select()
        .from(schema.bills)
        .where(eq(schema.bills.id, id))
        .limit(1);

      if (existing.length === 0 || existing[0].user_id !== userId) {
        reply.status(404).send({ error: 'Not found' });
        return;
      }

      if (request.body.due_day !== undefined && (request.body.due_day < 1 || request.body.due_day > 31)) {
        reply.status(400).send({ error: 'due_day must be between 1 and 31' });
        return;
      }

      const updateData: any = { ...request.body };
      if (updateData.amount !== undefined) {
        updateData.amount = updateData.amount.toString();
      }

      await app.db
        .update(schema.bills)
        .set(updateData)
        .where(eq(schema.bills.id, id));

      const [updated] = await app.db
        .select()
        .from(schema.bills)
        .where(eq(schema.bills.id, id));

      app.logger.info({ billId: id }, 'Bill updated');
      return updated;
    }
  );

  fastify.delete(
    '/api/bills/:id',
    {
      schema: {
        description: 'Delete a bill',
        tags: ['bills'],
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
      app.logger.info({ billId: request.params.id }, 'Deleting bill');

      const userId = await getAuthenticatedUserId(request, reply, app);
      if (!userId) return;

      const { id } = request.params;

      const existing = await app.db
        .select()
        .from(schema.bills)
        .where(eq(schema.bills.id, id))
        .limit(1);

      if (existing.length === 0 || existing[0].user_id !== userId) {
        reply.status(404).send({ error: 'Not found' });
        return;
      }

      await app.db.delete(schema.bills).where(eq(schema.bills.id, id));

      app.logger.info({ billId: id }, 'Bill deleted');
      return { success: true };
    }
  );
}
