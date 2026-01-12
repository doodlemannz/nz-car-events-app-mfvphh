import type { App } from '../index.js';
import type { FastifyRequest, FastifyReply } from 'fastify';
import { eq } from 'drizzle-orm';
import * as schema from '../db/schema.js';

export function registerUserProfileRoutes(app: App) {
  const requireAuth = app.requireAuth();

  /**
   * GET /api/user/profile
   * Get current user's profile with location and car details
   * Protected - requires authentication
   */
  app.fastify.get('/api/user/profile', {
    schema: {
      description: 'Get current user profile with location and car details',
      tags: ['user'],
      response: {
        200: {
          type: 'object',
          properties: {
            id: { type: 'string' },
            userId: { type: 'string' },
            location: { type: 'string' },
            carMake: { type: 'string', nullable: true },
            carModel: { type: 'string', nullable: true },
            carYear: { type: 'string', nullable: true },
            carDetails: { type: 'string', nullable: true },
            createdAt: { type: 'string' },
            updatedAt: { type: 'string' },
          },
        },
      },
    },
  }, async (request: FastifyRequest, reply: FastifyReply) => {
    const session = await requireAuth(request, reply);
    if (!session) return;

    try {
      const profile = await app.db
        .select()
        .from(schema.userProfiles)
        .where(eq(schema.userProfiles.userId, session.user.id))
        .limit(1);

      if (!profile.length) {
        return reply.status(404).send({ error: 'User profile not found' });
      }

      const p = profile[0];
      return reply.status(200).send({
        id: p.id,
        userId: p.userId,
        location: p.location,
        carMake: p.carMake || null,
        carModel: p.carModel || null,
        carYear: p.carYear || null,
        carDetails: p.carDetails || null,
        createdAt: p.createdAt?.toISOString(),
        updatedAt: p.updatedAt?.toISOString(),
      });
    } catch (err) {
      app.logger.error('Failed to get user profile');
      return reply.status(500).send({ error: 'Failed to get user profile' });
    }
  });

  /**
   * PUT /api/user/profile
   * Update user profile, creates if doesn't exist
   * Protected - requires authentication
   */
  app.fastify.put('/api/user/profile', {
    schema: {
      description: 'Update user profile (location required, car details optional)',
      tags: ['user'],
      body: {
        type: 'object',
        required: ['location'],
        properties: {
          location: { type: 'string' },
          carMake: { type: 'string' },
          carModel: { type: 'string' },
          carYear: { type: 'string' },
          carDetails: { type: 'string' },
        },
      },
      response: {
        200: {
          type: 'object',
          properties: {
            id: { type: 'string' },
            message: { type: 'string' },
          },
        },
      },
    },
  }, async (request: FastifyRequest, reply: FastifyReply) => {
    const session = await requireAuth(request, reply);
    if (!session) return;

    const { location, carMake, carModel, carYear, carDetails } = request.body as {
      location: string;
      carMake?: string;
      carModel?: string;
      carYear?: string;
      carDetails?: string;
    };

    if (!location) {
      return reply.status(400).send({ error: 'Location is required' });
    }

    try {
      // Check if profile exists
      const existingProfile = await app.db
        .select()
        .from(schema.userProfiles)
        .where(eq(schema.userProfiles.userId, session.user.id))
        .limit(1);

      if (existingProfile.length > 0) {
        // Update existing profile
        await app.db.update(schema.userProfiles)
          .set({
            location,
            carMake: carMake || null,
            carModel: carModel || null,
            carYear: carYear || null,
            carDetails: carDetails || null,
          })
          .where(eq(schema.userProfiles.userId, session.user.id));

        return reply.status(200).send({
          id: existingProfile[0].id,
          message: 'User profile updated successfully',
        });
      }

      // Create new profile
      const [newProfile] = await app.db.insert(schema.userProfiles).values({
        userId: session.user.id,
        location,
        carMake: carMake || null,
        carModel: carModel || null,
        carYear: carYear || null,
        carDetails: carDetails || null,
      }).returning();

      return reply.status(200).send({
        id: newProfile.id,
        message: 'User profile created successfully',
      });
    } catch (err) {
      app.logger.error('Failed to update user profile');
      return reply.status(500).send({ error: 'Failed to update user profile' });
    }
  });

  /**
   * POST /api/user/profile/initialize
   * Create initial user profile
   * Protected - requires authentication
   */
  app.fastify.post('/api/user/profile/initialize', {
    schema: {
      description: 'Initialize user profile (location required, car details optional)',
      tags: ['user'],
      body: {
        type: 'object',
        required: ['location'],
        properties: {
          location: { type: 'string' },
          carMake: { type: 'string' },
          carModel: { type: 'string' },
          carYear: { type: 'string' },
          carDetails: { type: 'string' },
        },
      },
      response: {
        201: {
          type: 'object',
          properties: {
            id: { type: 'string' },
            message: { type: 'string' },
          },
        },
      },
    },
  }, async (request: FastifyRequest, reply: FastifyReply) => {
    const session = await requireAuth(request, reply);
    if (!session) return;

    const { location, carMake, carModel, carYear, carDetails } = request.body as {
      location: string;
      carMake?: string;
      carModel?: string;
      carYear?: string;
      carDetails?: string;
    };

    if (!location) {
      return reply.status(400).send({ error: 'Location is required' });
    }

    try {
      // Check if profile already exists
      const existingProfile = await app.db
        .select()
        .from(schema.userProfiles)
        .where(eq(schema.userProfiles.userId, session.user.id))
        .limit(1);

      if (existingProfile.length > 0) {
        return reply.status(409).send({ error: 'User profile already exists' });
      }

      // Create new profile
      const [newProfile] = await app.db.insert(schema.userProfiles).values({
        userId: session.user.id,
        location,
        carMake: carMake || null,
        carModel: carModel || null,
        carYear: carYear || null,
        carDetails: carDetails || null,
      }).returning();

      return reply.status(201).send({
        id: newProfile.id,
        message: 'User profile initialized successfully',
      });
    } catch (err) {
      app.logger.error('Failed to initialize user profile');
      return reply.status(500).send({ error: 'Failed to initialize user profile' });
    }
  });
}
