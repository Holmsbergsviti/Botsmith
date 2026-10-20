import { FastifyPluginAsync, FastifyRequest } from 'fastify';
import fp from 'fastify-plugin';
import { SESSION_ENDED, sessionIsValid, sessionState } from '../lib/sessions.js';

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
    authenticate: (request: FastifyRequest) => Promise<void>;
  }
}

const authPlugin: FastifyPluginAsync = async (fastify) => {
  fastify.decorate('authenticate', async (request: FastifyRequest) => {
    await request.jwtVerify();
    // A valid signature isn't enough: the account must still exist and the session must not have been ended
    const { userId, iat } = request.user as JwtPayload & { iat?: number };
    if (!sessionIsValid(await sessionState(fastify, userId), iat)) {
      throw Object.assign(new Error(SESSION_ENDED), { statusCode: 401 });
    }
  });
};

export default fp(authPlugin, { name: 'auth', dependencies: [] });
