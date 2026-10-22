import type { FastifyInstance } from 'fastify';

/**
 * Delete one saved form answer or booking of a bot. The bot id is part of the match, so nobody can delete a row
 * of another bot by guessing its id. Returns whether a row was deleted.
 */
export async function removeSubmission(db: Pick<FastifyInstance['prisma'], 'submission'>, botId: string, submissionId: string): Promise<boolean> {
  const { count } = await db.submission.deleteMany({ where: { id: submissionId, botId } });
  return count > 0;
}
