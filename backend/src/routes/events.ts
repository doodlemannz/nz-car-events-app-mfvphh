import type { App } from '../index.js';
import type { FastifyRequest, FastifyReply } from 'fastify';
import { eq, and, desc, isNull } from 'drizzle-orm';
import * as schema from '../db/schema.js';
import { user } from '../db/auth-schema.js';

// Available event categories
const EVENT_CATEGORIES = ['Car Show', 'Track Day', 'Cruise', 'Car Meet', 'Drift Event', 'Festival', 'Motorsport', 'Autocross', 'Drag Racing', 'Other'] as const;

export function registerEventsRoutes(app: App) {
  const requireAuth = app.requireAuth();

  /**
   * GET /api/events/categories
   * Get available event categories
   * Public endpoint
   */
  app.fastify.get('/api/events/categories', {
    schema: {
      description: 'Get list of available event categories',
      tags: ['events'],
      response: {
        200: {
          type: 'array',
          items: { type: 'string' },
        },
      },
    },
  }, async () => {
    return EVENT_CATEGORIES;
  });

  /**
   * GET /api/events
   * List all verified car events sorted by date
   * Public endpoint
   */
  app.fastify.get('/api/events', {
    schema: {
      description: 'Get all verified car events',
      tags: ['events'],
      response: {
        200: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              id: { type: 'string' },
              title: { type: 'string' },
              description: { type: 'string' },
              location: { type: 'string' },
              city: { type: 'string' },
              category: { type: 'string' },
              date: { type: 'string' },
              endDate: { type: 'string' },
              imageUrl: { type: 'string', nullable: true },
              organizerName: { type: 'string' },
              verified: { type: 'boolean' },
              createdAt: { type: 'string' },
            },
          },
        },
      },
    },
  }, async () => {
    const verifiedEvents = await app.db
      .select({
        id: schema.events.id,
        title: schema.events.title,
        description: schema.events.description,
        location: schema.events.location,
        city: schema.events.city,
        category: schema.events.category,
        date: schema.events.date,
        endDate: schema.events.endDate,
        imageKey: schema.events.imageKey,
        organizerId: schema.events.organizerId,
        organizerName: user.name,
        verified: schema.events.verified,
        createdAt: schema.events.createdAt,
      })
      .from(schema.events)
      .innerJoin(user, eq(schema.events.organizerId, user.id))
      .where(eq(schema.events.verified, true))
      .orderBy(desc(schema.events.date));

    // Generate signed URLs for event images
    const eventsWithUrls = await Promise.all(
      verifiedEvents.map(async (event) => {
        let imageUrl: string | null = null;
        if (event.imageKey) {
          try {
            const { url } = await app.storage.getSignedUrl(event.imageKey);
            imageUrl = url;
          } catch (err) {
            app.logger.error(`Failed to generate signed URL for image key: ${event.imageKey}`);
          }
        }
        return {
          id: event.id,
          title: event.title,
          description: event.description,
          location: event.location,
          city: event.city,
          category: event.category,
          date: event.date?.toISOString(),
          endDate: event.endDate?.toISOString(),
          imageUrl,
          organizerName: event.organizerName,
          verified: event.verified,
          createdAt: event.createdAt?.toISOString(),
        };
      })
    );

    return eventsWithUrls;
  });

  /**
   * GET /api/events/:id
   * View single event details
   * Public endpoint
   */
  app.fastify.get('/api/events/:id', {
    schema: {
      description: 'Get a specific event details',
      tags: ['events'],
      params: {
        type: 'object',
        properties: {
          id: { type: 'string' },
        },
      },
      response: {
        200: {
          type: 'object',
          properties: {
            id: { type: 'string' },
            title: { type: 'string' },
            description: { type: 'string' },
            location: { type: 'string' },
            city: { type: 'string' },
            category: { type: 'string' },
            date: { type: 'string' },
            endDate: { type: 'string' },
            imageUrl: { type: 'string', nullable: true },
            organizerName: { type: 'string' },
            organizerId: { type: 'string' },
            verified: { type: 'boolean' },
            createdAt: { type: 'string' },
          },
        },
      },
    },
  }, async (request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) => {
    const { id } = request.params;

    const event = await app.db
      .select({
        id: schema.events.id,
        title: schema.events.title,
        description: schema.events.description,
        location: schema.events.location,
        city: schema.events.city,
        category: schema.events.category,
        date: schema.events.date,
        endDate: schema.events.endDate,
        imageKey: schema.events.imageKey,
        organizerId: schema.events.organizerId,
        organizerName: user.name,
        verified: schema.events.verified,
        createdAt: schema.events.createdAt,
      })
      .from(schema.events)
      .innerJoin(user, eq(schema.events.organizerId, user.id))
      .where(eq(schema.events.id, id))
      .limit(1);

    if (!event.length || !event[0].verified) {
      return reply.status(404).send({ error: 'Event not found' });
    }

    const eventData = event[0];
    let imageUrl: string | null = null;
    if (eventData.imageKey) {
      try {
        const { url } = await app.storage.getSignedUrl(eventData.imageKey);
        imageUrl = url;
      } catch (err) {
        app.logger.error(`Failed to generate signed URL for image key: ${eventData.imageKey}`);
      }
    }

    return {
      id: eventData.id,
      title: eventData.title,
      description: eventData.description,
      location: eventData.location,
      city: eventData.city,
      category: eventData.category,
      date: eventData.date?.toISOString(),
      endDate: eventData.endDate?.toISOString(),
      imageUrl,
      organizerName: eventData.organizerName,
      organizerId: eventData.organizerId,
      verified: eventData.verified,
      createdAt: eventData.createdAt?.toISOString(),
    };
  });

  /**
   * POST /api/events
   * Create a new event (unverified by default)
   * Protected - requires authentication
   */
  app.fastify.post('/api/events', {
    schema: {
      description: 'Create a new car event',
      tags: ['events'],
      body: {
        type: 'object',
        required: ['title', 'description', 'location', 'city', 'category', 'date', 'endDate'],
        properties: {
          title: { type: 'string' },
          description: { type: 'string' },
          location: { type: 'string' },
          city: { type: 'string' },
          category: { type: 'string', enum: ['Car Show', 'Track Day', 'Cruise', 'Car Meet', 'Drift Event', 'Festival', 'Motorsport', 'Autocross', 'Drag Racing', 'Other'] },
          date: { type: 'string' },
          endDate: { type: 'string' },
        },
      },
      response: {
        201: {
          type: 'object',
          properties: {
            id: { type: 'string' },
            title: { type: 'string' },
            category: { type: 'string' },
            verified: { type: 'boolean' },
            message: { type: 'string' },
          },
        },
      },
    },
  }, async (request: FastifyRequest, reply: FastifyReply) => {
    const session = await requireAuth(request, reply);
    if (!session) return;

    // Check user role - must be approved to create events
    const userRole = await app.db
      .select()
      .from(schema.userRoles)
      .where(eq(schema.userRoles.userId, session.user.id))
      .limit(1);

    if (!userRole.length || userRole[0].role === 'pending') {
      return reply.status(403).send({
        error: 'Your account is pending admin approval. You cannot create events until your account is approved.',
      });
    }

    const { title, description, location, city, category, date, endDate } = request.body as {
      title: string;
      description: string;
      location: string;
      city: string;
      category: string;
      date: string;
      endDate: string;
    };

    // Validate required fields
    if (!title || !description || !location || !city || !category || !date || !endDate) {
      return reply.status(400).send({ error: 'Missing required fields' });
    }

    const [newEvent] = await app.db.insert(schema.events).values({
      title,
      description,
      location,
      city,
      category: category as 'Car Show' | 'Track Day' | 'Cruise' | 'Car Meet' | 'Drift Event' | 'Festival' | 'Motorsport' | 'Autocross' | 'Drag Racing' | 'Other',
      date: new Date(date),
      endDate: new Date(endDate),
      organizerId: session.user.id,
      verified: false,
    }).returning();

    return reply.status(201).send({
      id: newEvent.id,
      title: newEvent.title,
      category: newEvent.category,
      verified: newEvent.verified,
      message: 'Event created successfully and is pending verification',
    });
  });

  /**
   * PUT /api/events/:id
   * Edit user's own events
   * Protected - requires authentication and event ownership
   */
  app.fastify.put('/api/events/:id', {
    schema: {
      description: 'Update your own event',
      tags: ['events'],
      params: {
        type: 'object',
        properties: {
          id: { type: 'string' },
        },
      },
      body: {
        type: 'object',
        properties: {
          title: { type: 'string' },
          description: { type: 'string' },
          location: { type: 'string' },
          city: { type: 'string' },
          date: { type: 'string' },
          endDate: { type: 'string' },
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
  }, async (request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) => {
    const session = await requireAuth(request, reply);
    if (!session) return;

    const { id } = request.params;
    const { title, description, location, city, date, endDate } = request.body as {
      title?: string;
      description?: string;
      location?: string;
      city?: string;
      date?: string;
      endDate?: string;
    };

    // Check if event exists and belongs to user
    const event = await app.db
      .select()
      .from(schema.events)
      .where(eq(schema.events.id, id))
      .limit(1);

    if (!event.length) {
      return reply.status(404).send({ error: 'Event not found' });
    }

    if (event[0].organizerId !== session.user.id) {
      return reply.status(403).send({ error: 'Unauthorized - you can only edit your own events' });
    }

    const updateData: Partial<typeof schema.events.$inferInsert> = {};
    if (title) updateData.title = title;
    if (description) updateData.description = description;
    if (location) updateData.location = location;
    if (city) updateData.city = city;
    if (date) updateData.date = new Date(date);
    if (endDate) updateData.endDate = new Date(endDate);

    await app.db.update(schema.events)
      .set(updateData)
      .where(eq(schema.events.id, id));

    return reply.status(200).send({
      id,
      message: 'Event updated successfully',
    });
  });

  /**
   * DELETE /api/events/:id
   * Delete user's own events
   * Protected - requires authentication and event ownership
   */
  app.fastify.delete('/api/events/:id', {
    schema: {
      description: 'Delete your own event',
      tags: ['events'],
      params: {
        type: 'object',
        properties: {
          id: { type: 'string' },
        },
      },
      response: {
        200: {
          type: 'object',
          properties: {
            message: { type: 'string' },
          },
        },
      },
    },
  }, async (request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) => {
    const session = await requireAuth(request, reply);
    if (!session) return;

    const { id } = request.params;

    // Check if event exists and belongs to user
    const event = await app.db
      .select()
      .from(schema.events)
      .where(eq(schema.events.id, id))
      .limit(1);

    if (!event.length) {
      return reply.status(404).send({ error: 'Event not found' });
    }

    if (event[0].organizerId !== session.user.id) {
      return reply.status(403).send({ error: 'Unauthorized - you can only delete your own events' });
    }

    // Delete associated image if it exists
    if (event[0].imageKey) {
      try {
        await app.storage.delete(event[0].imageKey);
      } catch (err) {
        app.logger.error(`Failed to delete image with key: ${event[0].imageKey}`);
      }
    }

    await app.db.delete(schema.events).where(eq(schema.events.id, id));

    return reply.status(200).send({
      message: 'Event deleted successfully',
    });
  });

  /**
   * GET /api/events/my-events
   * View user's own events (verified and unverified)
   * Protected - requires authentication
   */
  app.fastify.get('/api/events/my-events', {
    schema: {
      description: 'Get your own events',
      tags: ['events'],
      response: {
        200: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              id: { type: 'string' },
              title: { type: 'string' },
              description: { type: 'string' },
              location: { type: 'string' },
              city: { type: 'string' },
              category: { type: 'string' },
              date: { type: 'string' },
              endDate: { type: 'string' },
              imageUrl: { type: 'string', nullable: true },
              verified: { type: 'boolean' },
              createdAt: { type: 'string' },
            },
          },
        },
      },
    },
  }, async (request: FastifyRequest, reply: FastifyReply) => {
    const session = await requireAuth(request, reply);
    if (!session) return;

    const userEvents = await app.db
      .select({
        id: schema.events.id,
        title: schema.events.title,
        description: schema.events.description,
        location: schema.events.location,
        city: schema.events.city,
        category: schema.events.category,
        date: schema.events.date,
        endDate: schema.events.endDate,
        imageKey: schema.events.imageKey,
        verified: schema.events.verified,
        createdAt: schema.events.createdAt,
      })
      .from(schema.events)
      .where(eq(schema.events.organizerId, session.user.id))
      .orderBy(desc(schema.events.date));

    // Generate signed URLs for event images
    const eventsWithUrls = await Promise.all(
      userEvents.map(async (event) => {
        let imageUrl: string | null = null;
        if (event.imageKey) {
          try {
            const { url } = await app.storage.getSignedUrl(event.imageKey);
            imageUrl = url;
          } catch (err) {
            app.logger.error(`Failed to generate signed URL for image key: ${event.imageKey}`);
          }
        }
        return {
          id: event.id,
          title: event.title,
          description: event.description,
          location: event.location,
          city: event.city,
          category: event.category,
          date: event.date?.toISOString(),
          endDate: event.endDate?.toISOString(),
          imageUrl,
          verified: event.verified,
          createdAt: event.createdAt?.toISOString(),
        };
      })
    );

    return eventsWithUrls;
  });

  /**
   * GET /api/events/pending
   * View unverified events awaiting approval
   * Admin - requires verified user status
   */
  app.fastify.get('/api/events/pending', {
    schema: {
      description: 'Get pending events awaiting verification (admin only)',
      tags: ['events'],
      response: {
        200: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              id: { type: 'string' },
              title: { type: 'string' },
              description: { type: 'string' },
              location: { type: 'string' },
              city: { type: 'string' },
              category: { type: 'string' },
              date: { type: 'string' },
              endDate: { type: 'string' },
              imageUrl: { type: 'string', nullable: true },
              organizerName: { type: 'string' },
              organizerId: { type: 'string' },
              createdAt: { type: 'string' },
            },
          },
        },
      },
    },
  }, async (request: FastifyRequest, reply: FastifyReply) => {
    const session = await requireAuth(request, reply);
    if (!session) return;

    // Check if user is verified (admin)
    if (!session.user.emailVerified) {
      return reply.status(403).send({ error: 'Unauthorized - only verified users can view pending events' });
    }

    const pendingEvents = await app.db
      .select({
        id: schema.events.id,
        title: schema.events.title,
        description: schema.events.description,
        location: schema.events.location,
        city: schema.events.city,
        category: schema.events.category,
        date: schema.events.date,
        endDate: schema.events.endDate,
        imageKey: schema.events.imageKey,
        organizerId: schema.events.organizerId,
        organizerName: user.name,
        createdAt: schema.events.createdAt,
      })
      .from(schema.events)
      .innerJoin(user, eq(schema.events.organizerId, user.id))
      .where(eq(schema.events.verified, false))
      .orderBy(schema.events.createdAt);

    // Generate signed URLs for event images
    const eventsWithUrls = await Promise.all(
      pendingEvents.map(async (event) => {
        let imageUrl: string | null = null;
        if (event.imageKey) {
          try {
            const { url } = await app.storage.getSignedUrl(event.imageKey);
            imageUrl = url;
          } catch (err) {
            app.logger.error(`Failed to generate signed URL for image key: ${event.imageKey}`);
          }
        }
        return {
          id: event.id,
          title: event.title,
          description: event.description,
          location: event.location,
          city: event.city,
          category: event.category,
          date: event.date?.toISOString(),
          endDate: event.endDate?.toISOString(),
          imageUrl,
          organizerName: event.organizerName,
          organizerId: event.organizerId,
          createdAt: event.createdAt?.toISOString(),
        };
      })
    );

    return eventsWithUrls;
  });

  /**
   * PUT /api/events/:id/verify
   * Approve or reject events
   * Admin - requires verified user status
   */
  app.fastify.put('/api/events/:id/verify', {
    schema: {
      description: 'Verify/approve an event (admin only)',
      tags: ['events'],
      params: {
        type: 'object',
        properties: {
          id: { type: 'string' },
        },
      },
      body: {
        type: 'object',
        required: ['verified'],
        properties: {
          verified: { type: 'boolean' },
        },
      },
      response: {
        200: {
          type: 'object',
          properties: {
            id: { type: 'string' },
            verified: { type: 'boolean' },
            message: { type: 'string' },
          },
        },
      },
    },
  }, async (request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) => {
    const session = await requireAuth(request, reply);
    if (!session) return;

    // Check if user is verified (admin)
    if (!session.user.emailVerified) {
      return reply.status(403).send({ error: 'Unauthorized - only verified users can verify events' });
    }

    const { id } = request.params;
    const { verified } = request.body as { verified: boolean };

    // Check if event exists
    const event = await app.db
      .select()
      .from(schema.events)
      .where(eq(schema.events.id, id))
      .limit(1);

    if (!event.length) {
      return reply.status(404).send({ error: 'Event not found' });
    }

    await app.db.update(schema.events)
      .set({ verified })
      .where(eq(schema.events.id, id));

    return reply.status(200).send({
      id,
      verified,
      message: verified ? 'Event verified successfully' : 'Event rejected successfully',
    });
  });
}
