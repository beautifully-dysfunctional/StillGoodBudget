import type { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import type { App } from '../index.js';
import { eq } from 'drizzle-orm';
import * as schema from '../db/schema/schema.js';
import { getAuthenticatedUserId } from '../helpers.js';

interface UpdateProfileBody {
  timezone?: string;
  notification_time?: string;
  is_plus?: boolean;
  revenuecat_id?: string;
  onboarding_complete?: boolean;
  expo_push_token?: string;
}

export function registerProfileRoutes(app: App, fastify: FastifyInstance) {
  fastify.get(
    '/api/profile',
    {
      schema: {
        description: 'Get user profile',
        tags: ['profile'],
        response: {
          200: {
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
      app.logger.info({ path: '/api/profile' }, 'Getting user profile');

      const userId = await getAuthenticatedUserId(request, reply, app);
      if (!userId) return;

      const profile = await app.db
        .select()
        .from(schema.users)
        .where(eq(schema.users.id, userId))
        .limit(1);

      if (profile.length > 0) {
        app.logger.info({ userId }, 'Profile retrieved successfully');
        return profile[0];
      }

      // Create default profile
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
      app.logger.info({ userId }, 'Profile created successfully');

      return newProfile;
    }
  );

  fastify.put(
    '/api/profile',
    {
      schema: {
        description: 'Update user profile',
        tags: ['profile'],
        body: {
          type: 'object',
          properties: {
            timezone: { type: 'string' },
            notification_time: { type: 'string' },
            is_plus: { type: 'boolean' },
            revenuecat_id: { type: 'string' },
            onboarding_complete: { type: 'boolean' },
            expo_push_token: { type: 'string' },
          },
        },
        response: {
          200: {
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
      request: FastifyRequest<{ Body: UpdateProfileBody }>,
      reply: FastifyReply
    ) => {
      app.logger.info({ body: request.body }, 'Updating user profile');

      const userId = await getAuthenticatedUserId(request, reply, app);
      if (!userId) return;

      const session = await app.auth.api.getSession({
        headers: new Headers({
          Authorization: request.headers.authorization || '',
        }),
      });

      const updateData: any = { ...request.body };
      if (!updateData.email && session?.user?.email) {
        updateData.email = session.user.email;
      }

      const existing = await app.db
        .select()
        .from(schema.users)
        .where(eq(schema.users.id, userId))
        .limit(1);

      if (existing.length > 0) {
        await app.db
          .update(schema.users)
          .set(updateData)
          .where(eq(schema.users.id, userId));
      } else {
        await app.db.insert(schema.users).values({
          id: userId,
          email: session?.user?.email || '',
          ...updateData,
        });
      }

      const updated = await app.db
        .select()
        .from(schema.users)
        .where(eq(schema.users.id, userId))
        .limit(1);

      app.logger.info({ userId }, 'Profile updated successfully');
      return updated[0];
    }
  );
}
