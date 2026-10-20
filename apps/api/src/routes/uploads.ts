import crypto from 'crypto';
import { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import { isBucketName, storageOrigin, storageUrl } from '../lib/storage.js';
import { LIMITS, blockedFor, recordAttempt, tooMany } from '../lib/throttle.js';

// Photos go straight from the browser to Supabase Storage, so they never pass through the
// Netlify function (which can't take bodies over ~6 MB). We only hand out a one-time upload link.
// Needs SUPABASE_URL and SUPABASE_SERVICE_KEY, plus a public bucket (SUPABASE_BUCKET, default "images").

const EXTENSIONS: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

const body = z.object({
  contentType: z.string().refine((type) => type in EXTENSIONS, 'Only JPG, PNG or WebP photos'),
  size: z.number().int().positive().max(MAX_IMAGE_BYTES, 'Photos can be up to 5 MB').optional(),
});

const uploadRoutes: FastifyPluginAsync = async (fastify) => {
  fastify.post('/sign', { preHandler: [fastify.authenticate] }, async (request, reply) => {
    const base = storageOrigin(process.env.SUPABASE_URL);
    const key = process.env.SUPABASE_SERVICE_KEY;
    const bucket = process.env.SUPABASE_BUCKET ?? 'images';
    if (!base || !key || !isBucketName(bucket)) return reply.status(503).send({ error: 'Photo uploads are not set up yet. Paste an image link instead.' });

    const parsed = body.safeParse(request.body);
    if (!parsed.success) return reply.status(400).send({ error: parsed.error.issues[0]?.message ?? 'Invalid photo' });

    // Each signed link is storage someone pays for, so a person gets 60 an hour
    const limits = [LIMITS.uploadUser(request.user.userId)];
    const wait = await blockedFor(fastify, limits);
    if (wait) return reply.status(429).send({ error: tooMany(wait) });
    await recordAttempt(fastify, limits);

    const path = `${request.user.userId}/${crypto.randomBytes(12).toString('hex')}.${EXTENSIONS[parsed.data.contentType]}`;
    const res = await fetch(storageUrl(base, `object/upload/sign/${bucket}/${path}`), {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, apikey: key, 'Content-Type': 'application/json' },
      body: '{}',
    });
    if (!res.ok) {
      fastify.log.warn({ status: res.status }, 'Could not sign a photo upload');
      return reply.status(502).send({ error: 'Could not start the upload. Try again.' });
    }
    const { url } = (await res.json()) as { url: string };
    // The upload link is built here from the answer's path, so it can only ever point at our storage
    const uploadUrl = new URL(`/storage/v1${url}`, base);
    if (uploadUrl.origin !== base) return reply.status(502).send({ error: 'Could not start the upload. Try again.' });
    return reply.send({
      uploadUrl: uploadUrl.toString(),
      publicUrl: storageUrl(base, `object/public/${bucket}/${path}`),
    });
  });
};

export default uploadRoutes;
