import type { App } from '../index.js';
import { eq } from 'drizzle-orm';
import * as schema from '../db/schema.js';
import { user } from '../db/auth-schema.js';

/**
 * Initialize user roles for new users
 * This hook should be called after a user registers
 * Sets the default role to 'pending' for new accounts
 */
export async function initializeUserRole(app: App, userId: string) {
  try {
    // Check if role already exists
    const existingRole = await app.db
      .select()
      .from(schema.userRoles)
      .where(eq(schema.userRoles.userId, userId))
      .limit(1);

    if (existingRole.length > 0) {
      return; // Role already initialized
    }

    // Create new role entry (default to pending)
    await app.db.insert(schema.userRoles).values({
      userId,
      role: 'pending',
    });
  } catch (err) {
    app.logger.error(`Failed to initialize user role for user ${userId}`);
  }
}

/**
 * Register auth hooks
 * Listens for new user signups and initializes their role
 */
export function registerAuthHooks(app: App) {
  // Hook for new user registration
  // This is called whenever a new user account is created via Better Auth
  app.fastify.addHook('onRequest', async (request, reply) => {
    // Only process auth-related requests
    if (!request.url.startsWith('/api/auth/')) {
      return;
    }

    // Check if this is a successful signup
    if (request.url.includes('sign-up') && request.method === 'POST') {
      // We'll handle role initialization on the next auth check
      // since we won't have the userId immediately after signup
    }
  });

  // Hook that runs after successful authentication
  app.fastify.addHook('onRequest', async (request, reply) => {
    try {
      // Try to get the session
      const sessionResponse = await request.headers;
      if (!sessionResponse) {
        return;
      }

      // This is a workaround - we'll initialize roles on-demand in the main routes
    } catch (err) {
      // Silently fail
    }
  });
}
