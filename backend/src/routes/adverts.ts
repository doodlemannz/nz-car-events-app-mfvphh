import type { App } from '../index.js';
import type { FastifyRequest, FastifyReply } from 'fastify';
import { eq } from 'drizzle-orm';
import * as schema from '../db/schema.js';

export function registerAdvertsRoutes(app: App) {
  /**
   * GET /api/adverts
   * List active adverts
   * Public endpoint
   */
  app.fastify.get('/api/adverts', {
    schema: {
      description: 'Get all active adverts',
      tags: ['adverts'],
      response: {
        200: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              id: { type: 'string' },
              title: { type: 'string' },
              imageUrl: { type: 'string' },
              link: { type: 'string' },
              createdAt: { type: 'string' },
            },
          },
        },
      },
    },
  }, async () => {
    const activeAdverts = await app.db
      .select({
        id: schema.adverts.id,
        title: schema.adverts.title,
        imageKey: schema.adverts.imageKey,
        link: schema.adverts.link,
        createdAt: schema.adverts.createdAt,
      })
      .from(schema.adverts)
      .where(eq(schema.adverts.active, true));

    // Generate signed URLs for advert images
    const advertsWithUrls = await Promise.all(
      activeAdverts.map(async (advert) => {
        let imageUrl = '';
        try {
          const { url } = await app.storage.getSignedUrl(advert.imageKey);
          imageUrl = url;
        } catch (err) {
          app.logger.error(`Failed to generate signed URL for image key: ${advert.imageKey}`);
        }
        return {
          id: advert.id,
          title: advert.title,
          imageUrl,
          link: advert.link,
          createdAt: advert.createdAt?.toISOString(),
        };
      })
    );

    return advertsWithUrls;
  });
}
