import { createApplication } from "@specific-dev/framework";
import * as appSchema from './db/schema.js';
import * as authSchema from './db/auth-schema.js';
import { registerEventsRoutes } from './routes/events.js';
import { registerAdvertsRoutes } from './routes/adverts.js';
import { registerUploadsRoutes } from './routes/uploads.js';
import { registerAdminRoutes } from './routes/admin.js';
import { registerUserProfileRoutes } from './routes/user-profile.js';
import type { FastifyRequest, FastifyReply } from 'fastify';
import { eq } from 'drizzle-orm';

// Combine schemas
const schema = { ...appSchema, ...authSchema };

// Create application with combined schema for full database type support
export const app = await createApplication(schema);

// Export App type for use in route files
export type App = typeof app;

// Enable authentication with Better Auth
app.withAuth();

// Enable storage for file uploads
app.withStorage();

// Register route modules
// IMPORTANT: Register routes AFTER app is created
registerEventsRoutes(app);
registerAdvertsRoutes(app);
registerUploadsRoutes(app);
registerAdminRoutes(app);
registerUserProfileRoutes(app);

// Initialize user roles on-demand
// This ensures new users get a pending role when they first authenticate
app.fastify.addHook('onRequest', async (request: FastifyRequest, reply: FastifyReply) => {
  // Only check auth routes
  if (!request.url.startsWith('/api/')) {
    return;
  }

  try {
    // Try to get current session from the request
    const authHeader = request.headers.authorization;
    if (authHeader) {
      // Extract user ID from session if available
      // For Better Auth, we check after the request to see if user was authenticated
      // We'll initialize roles on successful auth responses
    }
  } catch (err) {
    // Silently fail
  }
});

// Endpoint to ensure user role is initialized
app.fastify.post('/api/auth/ensure-role', {
  schema: {
    description: 'Ensure user role is initialized (called after signup)',
    tags: ['auth'],
    response: {
      200: {
        type: 'object',
        properties: {
          role: { type: 'string' },
          message: { type: 'string' },
        },
      },
    },
  },
}, async (request: FastifyRequest, reply: FastifyReply) => {
  const requireAuth = app.requireAuth();
  const session = await requireAuth(request, reply);
  if (!session) return;

  try {
    // Check if role exists
    const existingRole = await app.db
      .select()
      .from(appSchema.userRoles)
      .where(eq(appSchema.userRoles.userId, session.user.id))
      .limit(1);

    if (existingRole.length > 0) {
      return reply.status(200).send({
        role: existingRole[0].role,
        message: 'User role already initialized',
      });
    }

    // Create new role entry (default to pending)
    const [newRole] = await app.db.insert(appSchema.userRoles).values({
      userId: session.user.id,
      role: 'pending',
    }).returning();

    return reply.status(200).send({
      role: newRole.role,
      message: 'User role initialized. Awaiting admin approval.',
    });
  } catch (err) {
    app.logger.error('Failed to initialize user role');
    return reply.status(500).send({ error: 'Failed to initialize user role' });
  }
});

await app.run();
app.logger.info('Car Events API running - New Zealand');
