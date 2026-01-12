import type { App } from '../index.js';
import type { FastifyRequest, FastifyReply } from 'fastify';
import { eq } from 'drizzle-orm';
import * as schema from '../db/schema.js';
import { user } from '../db/auth-schema.js';

export function registerAdminRoutes(app: App) {
  const requireAuth = app.requireAuth();

  /**
   * Middleware to check admin role
   */
  async function requireAdmin(request: FastifyRequest, reply: FastifyReply) {
    const session = await requireAuth(request, reply);
    if (!session) return null;

    const userRole = await app.db
      .select()
      .from(schema.userRoles)
      .where(eq(schema.userRoles.userId, session.user.id))
      .limit(1);

    if (!userRole.length || userRole[0].role !== 'admin') {
      reply.status(403).send({ error: 'Unauthorized - admin access required' });
      return null;
    }

    return session;
  }

  /**
   * GET /api/admin/pending-users
   * List users awaiting approval
   * Admin only
   */
  app.fastify.get('/api/admin/pending-users', {
    schema: {
      description: 'Get pending user accounts awaiting approval',
      tags: ['admin'],
      response: {
        200: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              userId: { type: 'string' },
              userName: { type: 'string' },
              userEmail: { type: 'string' },
              createdAt: { type: 'string' },
            },
          },
        },
      },
    },
  }, async (request: FastifyRequest, reply: FastifyReply) => {
    if (!(await requireAdmin(request, reply))) return;

    const pendingUsers = await app.db
      .select({
        userId: schema.userRoles.userId,
        userName: user.name,
        userEmail: user.email,
        createdAt: schema.userRoles.createdAt,
      })
      .from(schema.userRoles)
      .innerJoin(user, eq(schema.userRoles.userId, user.id))
      .where(eq(schema.userRoles.role, 'pending'));

    return pendingUsers.map((u) => ({
      userId: u.userId,
      userName: u.userName,
      userEmail: u.userEmail,
      createdAt: u.createdAt?.toISOString(),
    }));
  });

  /**
   * POST /api/admin/approve-user/:userId
   * Approve a pending user
   * Admin only
   */
  app.fastify.post('/api/admin/approve-user/:userId', {
    schema: {
      description: 'Approve a pending user account',
      tags: ['admin'],
      params: {
        type: 'object',
        properties: {
          userId: { type: 'string' },
        },
      },
      response: {
        200: {
          type: 'object',
          properties: {
            userId: { type: 'string' },
            role: { type: 'string' },
            message: { type: 'string' },
          },
        },
      },
    },
  }, async (request: FastifyRequest<{ Params: { userId: string } }>, reply: FastifyReply) => {
    if (!(await requireAdmin(request, reply))) return;

    const { userId } = request.params;

    const userRole = await app.db
      .select()
      .from(schema.userRoles)
      .where(eq(schema.userRoles.userId, userId))
      .limit(1);

    if (!userRole.length) {
      return reply.status(404).send({ error: 'User not found' });
    }

    await app.db.update(schema.userRoles)
      .set({
        role: 'user',
        approvedAt: new Date(),
      })
      .where(eq(schema.userRoles.userId, userId));

    return reply.status(200).send({
      userId,
      role: 'user',
      message: 'User approved successfully',
    });
  });

  /**
   * POST /api/admin/reject-user/:userId
   * Reject and remove a pending user
   * Admin only
   */
  app.fastify.post('/api/admin/reject-user/:userId', {
    schema: {
      description: 'Reject a pending user and optionally provide reason',
      tags: ['admin'],
      params: {
        type: 'object',
        properties: {
          userId: { type: 'string' },
        },
      },
      body: {
        type: 'object',
        properties: {
          reason: { type: 'string' },
        },
      },
      response: {
        200: {
          type: 'object',
          properties: {
            userId: { type: 'string' },
            message: { type: 'string' },
          },
        },
      },
    },
  }, async (request: FastifyRequest<{ Params: { userId: string } }>, reply: FastifyReply) => {
    if (!(await requireAdmin(request, reply))) return;

    const { userId } = request.params;
    const { reason } = request.body as { reason?: string };

    const userRole = await app.db
      .select()
      .from(schema.userRoles)
      .where(eq(schema.userRoles.userId, userId))
      .limit(1);

    if (!userRole.length) {
      return reply.status(404).send({ error: 'User not found' });
    }

    // Mark as rejected
    await app.db.update(schema.userRoles)
      .set({
        role: 'pending',
        rejectedAt: new Date(),
        rejectionReason: reason,
      })
      .where(eq(schema.userRoles.userId, userId));

    return reply.status(200).send({
      userId,
      message: 'User rejected successfully',
    });
  });

  /**
   * GET /api/admin/users
   * List all users with their roles
   * Admin only
   */
  app.fastify.get('/api/admin/users', {
    schema: {
      description: 'Get all users with their roles and approval status',
      tags: ['admin'],
      response: {
        200: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              userId: { type: 'string' },
              userName: { type: 'string' },
              userEmail: { type: 'string' },
              role: { type: 'string' },
              approvedAt: { type: 'string', nullable: true },
              createdAt: { type: 'string' },
            },
          },
        },
      },
    },
  }, async (request: FastifyRequest, reply: FastifyReply) => {
    if (!(await requireAdmin(request, reply))) return;

    const users = await app.db
      .select({
        userId: schema.userRoles.userId,
        userName: user.name,
        userEmail: user.email,
        role: schema.userRoles.role,
        approvedAt: schema.userRoles.approvedAt,
        createdAt: schema.userRoles.createdAt,
      })
      .from(schema.userRoles)
      .innerJoin(user, eq(schema.userRoles.userId, user.id));

    return users.map((u) => ({
      userId: u.userId,
      userName: u.userName,
      userEmail: u.userEmail,
      role: u.role,
      approvedAt: u.approvedAt?.toISOString() || null,
      createdAt: u.createdAt?.toISOString(),
    }));
  });

  /**
   * GET /api/admin/pending-events
   * List unapproved events awaiting admin review
   * Admin only
   */
  app.fastify.get('/api/admin/pending-events', {
    schema: {
      description: 'Get pending events awaiting verification',
      tags: ['admin'],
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
              organizerName: { type: 'string' },
              organizerId: { type: 'string' },
              createdAt: { type: 'string' },
            },
          },
        },
      },
    },
  }, async (request: FastifyRequest, reply: FastifyReply) => {
    if (!(await requireAdmin(request, reply))) return;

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
        organizerId: schema.events.organizerId,
        organizerName: user.name,
        createdAt: schema.events.createdAt,
      })
      .from(schema.events)
      .innerJoin(user, eq(schema.events.organizerId, user.id))
      .where(eq(schema.events.verified, false));

    return pendingEvents.map((e) => ({
      id: e.id,
      title: e.title,
      description: e.description,
      location: e.location,
      city: e.city,
      category: e.category,
      date: e.date?.toISOString(),
      endDate: e.endDate?.toISOString(),
      organizerName: e.organizerName,
      organizerId: e.organizerId,
      createdAt: e.createdAt?.toISOString(),
    }));
  });

  /**
   * POST /api/admin/approve-event/:eventId
   * Approve an event
   * Admin only
   */
  app.fastify.post('/api/admin/approve-event/:eventId', {
    schema: {
      description: 'Approve a pending event',
      tags: ['admin'],
      params: {
        type: 'object',
        properties: {
          eventId: { type: 'string' },
        },
      },
      response: {
        200: {
          type: 'object',
          properties: {
            eventId: { type: 'string' },
            verified: { type: 'boolean' },
            message: { type: 'string' },
          },
        },
      },
    },
  }, async (request: FastifyRequest<{ Params: { eventId: string } }>, reply: FastifyReply) => {
    if (!(await requireAdmin(request, reply))) return;

    const { eventId } = request.params;

    const event = await app.db
      .select()
      .from(schema.events)
      .where(eq(schema.events.id, eventId))
      .limit(1);

    if (!event.length) {
      return reply.status(404).send({ error: 'Event not found' });
    }

    await app.db.update(schema.events)
      .set({ verified: true })
      .where(eq(schema.events.id, eventId));

    return reply.status(200).send({
      eventId,
      verified: true,
      message: 'Event approved successfully',
    });
  });

  /**
   * POST /api/admin/reject-event/:eventId
   * Reject and delete an event
   * Admin only
   */
  app.fastify.post('/api/admin/reject-event/:eventId', {
    schema: {
      description: 'Reject and delete a pending event',
      tags: ['admin'],
      params: {
        type: 'object',
        properties: {
          eventId: { type: 'string' },
        },
      },
      response: {
        200: {
          type: 'object',
          properties: {
            eventId: { type: 'string' },
            message: { type: 'string' },
          },
        },
      },
    },
  }, async (request: FastifyRequest<{ Params: { eventId: string } }>, reply: FastifyReply) => {
    if (!(await requireAdmin(request, reply))) return;

    const { eventId } = request.params;

    const event = await app.db
      .select()
      .from(schema.events)
      .where(eq(schema.events.id, eventId))
      .limit(1);

    if (!event.length) {
      return reply.status(404).send({ error: 'Event not found' });
    }

    // Delete associated image if it exists
    if (event[0].imageKey) {
      try {
        await app.storage.delete(event[0].imageKey);
      } catch (err) {
        app.logger.error(`Failed to delete event image with key: ${event[0].imageKey}`);
      }
    }

    await app.db.delete(schema.events).where(eq(schema.events.id, eventId));

    return reply.status(200).send({
      eventId,
      message: 'Event rejected and deleted successfully',
    });
  });

  /**
   * POST /api/admin/bulk-upload-events
   * Bulk upload events from CSV file
   * Admin only
   * CSV Format: title,description,location,city,category,date,endDate
   * Date format: ISO 8601 or YYYY-MM-DD HH:mm
   */
  app.fastify.post('/api/admin/bulk-upload-events', {
    schema: {
      description: 'Bulk upload events from CSV file',
      tags: ['admin'],
      consumes: ['multipart/form-data'],
      response: {
        200: {
          type: 'object',
          properties: {
            successCount: { type: 'number' },
            failureCount: { type: 'number' },
            errors: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  row: { type: 'number' },
                  error: { type: 'string' },
                },
              },
            },
            message: { type: 'string' },
          },
        },
      },
    },
  }, async (request: FastifyRequest, reply: FastifyReply) => {
    if (!(await requireAdmin(request, reply))) return;

    const data = await request.file();
    if (!data) {
      return reply.status(400).send({ error: 'No file provided' });
    }

    if (!data.filename.endsWith('.csv')) {
      return reply.status(400).send({ error: 'File must be a CSV' });
    }

    let buffer: Buffer;
    try {
      buffer = await data.toBuffer();
    } catch (err) {
      return reply.status(400).send({ error: 'Failed to read file' });
    }

    const csvContent = buffer.toString('utf-8');
    const lines = csvContent.trim().split('\n');

    if (lines.length < 2) {
      return reply.status(400).send({ error: 'CSV must contain at least a header row and one data row' });
    }

    // Parse CSV header
    const headers = lines[0].split(',').map((h) => h.trim().toLowerCase());
    const requiredHeaders = ['title', 'description', 'location', 'city', 'category', 'date', 'enddate'];
    const missingHeaders = requiredHeaders.filter((h) => !headers.includes(h));

    if (missingHeaders.length > 0) {
      return reply.status(400).send({
        error: `Missing required CSV columns: ${missingHeaders.join(', ')}`,
      });
    }

    const successCount = { value: 0 };
    const errors: Array<{ row: number; error: string }> = [];
    const adminSession = await requireAuth(request, reply);

    // Process each data row
    for (let i = 1; i < lines.length; i++) {
      const row = i + 1;
      const values = lines[i].split(',').map((v) => v.trim());

      if (values.length !== headers.length) {
        errors.push({
          row,
          error: `Expected ${headers.length} columns, got ${values.length}`,
        });
        continue;
      }

      try {
        const rowData: Record<string, string> = {};
        headers.forEach((header, idx) => {
          rowData[header] = values[idx];
        });

        const { title, description, location, city, category, date, enddate } = rowData;

        // Validate required fields
        if (!title || !description || !location || !city || !category || !date || !enddate) {
          errors.push({ row, error: 'Missing required fields' });
          continue;
        }

        // Parse dates
        let eventDate: Date;
        let eventEndDate: Date;

        try {
          eventDate = parseDate(date);
          eventEndDate = parseDate(enddate);
        } catch (err) {
          errors.push({
            row,
            error: 'Invalid date format. Use ISO 8601 or YYYY-MM-DD HH:mm',
          });
          continue;
        }

        // Validate date range
        if (eventDate >= eventEndDate) {
          errors.push({
            row,
            error: 'Event end date must be after start date',
          });
          continue;
        }

        // Create event (unverified by default)
        if (adminSession) {
          await app.db.insert(schema.events).values({
            title,
            description,
            location,
            city,
            category: category as 'Car Show' | 'Track Day' | 'Cruise' | 'Car Meet' | 'Drift Event' | 'Festival' | 'Motorsport' | 'Autocross' | 'Drag Racing' | 'Other',
            date: eventDate,
            endDate: eventEndDate,
            organizerId: adminSession.user.id,
            verified: false,
          });

          successCount.value++;
        }
      } catch (err) {
        errors.push({
          row,
          error: err instanceof Error ? err.message : 'Unknown error',
        });
      }
    }

    return reply.status(200).send({
      successCount: successCount.value,
      failureCount: errors.length,
      errors,
      message: `Bulk upload complete: ${successCount.value} events created, ${errors.length} failed`,
    });
  });
}

/**
 * Parse date string in ISO 8601 or YYYY-MM-DD HH:mm format
 */
function parseDate(dateString: string): Date {
  // Try ISO 8601 format first
  const isoDate = new Date(dateString);
  if (!isNaN(isoDate.getTime())) {
    return isoDate;
  }

  // Try YYYY-MM-DD HH:mm format
  const parts = dateString.match(/(\d{4})-(\d{2})-(\d{2})\s+(\d{2}):(\d{2})/);
  if (parts) {
    const [, year, month, day, hour, minute] = parts;
    return new Date(
      parseInt(year, 10),
      parseInt(month, 10) - 1,
      parseInt(day, 10),
      parseInt(hour, 10),
      parseInt(minute, 10)
    );
  }

  throw new Error(`Invalid date format: ${dateString}`);
}
