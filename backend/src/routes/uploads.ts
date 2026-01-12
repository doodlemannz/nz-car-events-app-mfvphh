import type { App } from '../index.js';
import type { FastifyRequest, FastifyReply } from 'fastify';
import { eq } from 'drizzle-orm';
import * as schema from '../db/schema.js';

export function registerUploadsRoutes(app: App) {
  const requireAuth = app.requireAuth();
  const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5MB

  /**
   * POST /api/uploads/event-image
   * Upload an image for an event
   * Protected - requires authentication
   */
  app.fastify.post('/api/uploads/event-image', {
    schema: {
      description: 'Upload an image for an event',
      tags: ['uploads'],
      consumes: ['multipart/form-data'],
      response: {
        200: {
          type: 'object',
          properties: {
            url: { type: 'string' },
            key: { type: 'string' },
            message: { type: 'string' },
          },
        },
      },
    },
  }, async (request: FastifyRequest, reply: FastifyReply) => {
    const session = await requireAuth(request, reply);
    if (!session) return;

    const data = await request.file({ limits: { fileSize: MAX_FILE_SIZE } });
    if (!data) {
      return reply.status(400).send({ error: 'No file provided' });
    }

    let buffer: Buffer;
    try {
      buffer = await data.toBuffer();
    } catch (err) {
      return reply.status(413).send({ error: 'File too large (max 5MB)' });
    }

    // Validate file type
    const validMimeTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
    if (!validMimeTypes.includes(data.mimetype)) {
      return reply.status(400).send({ error: 'Invalid file type. Only JPEG, PNG, WebP, and GIF are allowed' });
    }

    const key = `events/${Date.now()}-${data.filename}`;
    try {
      const uploadedKey = await app.storage.upload(key, buffer);
      const { url } = await app.storage.getSignedUrl(uploadedKey);

      return reply.status(200).send({
        url,
        key: uploadedKey,
        message: 'Image uploaded successfully',
      });
    } catch (err) {
      app.logger.error('Failed to upload event image');
      return reply.status(500).send({ error: 'Failed to upload image' });
    }
  });

  /**
   * POST /api/uploads/advert-image
   * Upload an image for an advert
   * Protected - requires authentication and verified status
   */
  app.fastify.post('/api/uploads/advert-image', {
    schema: {
      description: 'Upload an image for an advert (admin only)',
      tags: ['uploads'],
      consumes: ['multipart/form-data'],
      response: {
        200: {
          type: 'object',
          properties: {
            url: { type: 'string' },
            key: { type: 'string' },
            message: { type: 'string' },
          },
        },
      },
    },
  }, async (request: FastifyRequest, reply: FastifyReply) => {
    const session = await requireAuth(request, reply);
    if (!session) return;

    // Check if user is verified (admin)
    if (!session.user.emailVerified) {
      return reply.status(403).send({ error: 'Unauthorized - only verified users can upload advert images' });
    }

    const data = await request.file({ limits: { fileSize: MAX_FILE_SIZE } });
    if (!data) {
      return reply.status(400).send({ error: 'No file provided' });
    }

    let buffer: Buffer;
    try {
      buffer = await data.toBuffer();
    } catch (err) {
      return reply.status(413).send({ error: 'File too large (max 5MB)' });
    }

    // Validate file type
    const validMimeTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
    if (!validMimeTypes.includes(data.mimetype)) {
      return reply.status(400).send({ error: 'Invalid file type. Only JPEG, PNG, WebP, and GIF are allowed' });
    }

    const key = `adverts/${Date.now()}-${data.filename}`;
    try {
      const uploadedKey = await app.storage.upload(key, buffer);
      const { url } = await app.storage.getSignedUrl(uploadedKey);

      return reply.status(200).send({
        url,
        key: uploadedKey,
        message: 'Image uploaded successfully',
      });
    } catch (err) {
      app.logger.error('Failed to upload advert image');
      return reply.status(500).send({ error: 'Failed to upload image' });
    }
  });

  /**
   * POST /api/events/:id/image
   * Attach an uploaded image to an event
   * Protected - requires authentication and event ownership
   */
  app.fastify.post('/api/events/:id/image', {
    schema: {
      description: 'Attach an image to your event',
      tags: ['events'],
      params: {
        type: 'object',
        properties: {
          id: { type: 'string' },
        },
      },
      body: {
        type: 'object',
        required: ['imageKey'],
        properties: {
          imageKey: { type: 'string' },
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
    const { imageKey } = request.body as { imageKey: string };

    if (!imageKey) {
      return reply.status(400).send({ error: 'imageKey is required' });
    }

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
      return reply.status(403).send({ error: 'Unauthorized - you can only attach images to your own events' });
    }

    // Delete old image if it exists
    if (event[0].imageKey) {
      try {
        await app.storage.delete(event[0].imageKey);
      } catch (err) {
        app.logger.error(`Failed to delete old image with key: ${event[0].imageKey}`);
      }
    }

    // Attach new image
    await app.db.update(schema.events)
      .set({ imageKey })
      .where(eq(schema.events.id, id));

    return reply.status(200).send({
      id,
      message: 'Image attached to event successfully',
    });
  });

  /**
   * POST /api/adverts
   * Create a new advert with image
   * Protected - requires authentication and verified status
   */
  app.fastify.post('/api/adverts', {
    schema: {
      description: 'Create a new advert (admin only)',
      tags: ['adverts'],
      body: {
        type: 'object',
        required: ['title', 'imageKey', 'link'],
        properties: {
          title: { type: 'string' },
          imageKey: { type: 'string' },
          link: { type: 'string' },
        },
      },
      response: {
        201: {
          type: 'object',
          properties: {
            id: { type: 'string' },
            title: { type: 'string' },
            message: { type: 'string' },
          },
        },
      },
    },
  }, async (request: FastifyRequest, reply: FastifyReply) => {
    const session = await requireAuth(request, reply);
    if (!session) return;

    // Check if user is verified (admin)
    if (!session.user.emailVerified) {
      return reply.status(403).send({ error: 'Unauthorized - only verified users can create adverts' });
    }

    const { title, imageKey, link } = request.body as {
      title: string;
      imageKey: string;
      link: string;
    };

    if (!title || !imageKey || !link) {
      return reply.status(400).send({ error: 'Missing required fields: title, imageKey, link' });
    }

    const [newAdvert] = await app.db.insert(schema.adverts).values({
      title,
      imageKey,
      link,
      active: true,
    }).returning();

    return reply.status(201).send({
      id: newAdvert.id,
      title: newAdvert.title,
      message: 'Advert created successfully',
    });
  });

  /**
   * PUT /api/adverts/:id
   * Update an advert
   * Protected - requires authentication and verified status
   */
  app.fastify.put('/api/adverts/:id', {
    schema: {
      description: 'Update an advert (admin only)',
      tags: ['adverts'],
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
          imageKey: { type: 'string' },
          link: { type: 'string' },
          active: { type: 'boolean' },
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

    // Check if user is verified (admin)
    if (!session.user.emailVerified) {
      return reply.status(403).send({ error: 'Unauthorized - only verified users can update adverts' });
    }

    const { id } = request.params;
    const { title, imageKey, link, active } = request.body as {
      title?: string;
      imageKey?: string;
      link?: string;
      active?: boolean;
    };

    // Check if advert exists
    const advert = await app.db
      .select()
      .from(schema.adverts)
      .where(eq(schema.adverts.id, id))
      .limit(1);

    if (!advert.length) {
      return reply.status(404).send({ error: 'Advert not found' });
    }

    const updateData: Partial<typeof schema.adverts.$inferInsert> = {};
    if (title) updateData.title = title;
    if (imageKey) {
      // Delete old image if new one is provided
      if (advert[0].imageKey && advert[0].imageKey !== imageKey) {
        try {
          await app.storage.delete(advert[0].imageKey);
        } catch (err) {
          app.logger.error(`Failed to delete old advert image with key: ${advert[0].imageKey}`);
        }
      }
      updateData.imageKey = imageKey;
    }
    if (link) updateData.link = link;
    if (typeof active === 'boolean') updateData.active = active;

    await app.db.update(schema.adverts)
      .set(updateData)
      .where(eq(schema.adverts.id, id));

    return reply.status(200).send({
      id,
      message: 'Advert updated successfully',
    });
  });

  /**
   * DELETE /api/adverts/:id
   * Delete an advert
   * Protected - requires authentication and verified status
   */
  app.fastify.delete('/api/adverts/:id', {
    schema: {
      description: 'Delete an advert (admin only)',
      tags: ['adverts'],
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

    // Check if user is verified (admin)
    if (!session.user.emailVerified) {
      return reply.status(403).send({ error: 'Unauthorized - only verified users can delete adverts' });
    }

    const { id } = request.params;

    // Check if advert exists
    const advert = await app.db
      .select()
      .from(schema.adverts)
      .where(eq(schema.adverts.id, id))
      .limit(1);

    if (!advert.length) {
      return reply.status(404).send({ error: 'Advert not found' });
    }

    // Delete associated image
    try {
      await app.storage.delete(advert[0].imageKey);
    } catch (err) {
      app.logger.error(`Failed to delete advert image with key: ${advert[0].imageKey}`);
    }

    await app.db.delete(schema.adverts).where(eq(schema.adverts.id, id));

    return reply.status(200).send({
      message: 'Advert deleted successfully',
    });
  });
}
