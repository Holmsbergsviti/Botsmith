import { FastifyPluginAsync, FastifyReply, FastifyRequest } from 'fastify';
import fp from 'fastify-plugin';
import { SESSION_ENDED, sessionIsValid, sessionState } from '../lib/sessions.js';
import { GUEST_SIGN_UP, guestDenied } from '../lib/guests.js';

export interface JwtPayload {
  userId: string;
  /** Missing for accounts created through the Botsmith Telegram bot */
  email?: string | null;
}

declare module '@fastify/jwt' {
  interface FastifyJWT {
    payload: JwtPayload;
    user: JwtPayload;
  }
}

declare module 'fastify' {
  interface FastifyInstance {
    authenticate: (request: FastifyRequest, reply: FastifyReply) => Promise<unknown>;
  }
}

const authPlugin: FastifyPluginAsync = async (fastify) => {
  fastify.decorate('authenticate', async (request: FastifyRequest, reply: FastifyReply) => {
    await request.jwtVerify();
    // A valid signature isn't enough: the account must still exist and the session must not have been ended
    const { userId, iat } = request.user as JwtPayload & { iat?: number };
    const state = await sessionState(fastify, userId);
    if (!sessionIsValid(state, iat)) {
      throw Object.assign(new Error(SESSION_ENDED), { statusCode: 401 });
    }
    // Someone who has not signed up yet can build and try, but not connect a bot or use anything that costs money
    if (state.isGuest && guestDenied(request.method, request.routeOptions.url ?? '')) {
      return reply.status(403).send({ error: GUEST_SIGN_UP });
    }
  });
};

export default fp(authPlugin, { name: 'auth', dependencies: [] });
