import { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';

const body = z.object({ email: z.string().trim().toLowerCase().email().max(254) });

// Public: the landing page's "Get notified" form. Mounted at /api/waitlist
const waitlistRoutes: FastifyPluginAsync = async (fastify) => {
  fastify.post('/', async (request, reply) => {
    const result = body.safeParse(request.body);
    if (!result.success) return reply.status(400).send({ error: 'Enter a valid email' });
    // Same answer whether or not the email was already there, so the form can't be used to check emails
    await fastify.prisma.waitlistEntry.upsert({
      where: { email: result.data.email },
      create: { email: result.data.email },
      update: {},
    });
    return reply.send({ ok: true });
  });
};

export default waitlistRoutes;
