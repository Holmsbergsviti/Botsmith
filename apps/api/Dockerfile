FROM node:20-alpine AS base
RUN npm install -g pnpm@10.34.7

FROM base AS deps
WORKDIR /app
COPY package.json pnpm-workspace.yaml pnpm-lock.yaml ./
COPY apps/api/package.json ./apps/api/
COPY packages/db/package.json ./packages/db/
COPY packages/flow/package.json ./packages/flow/
RUN pnpm install --frozen-lockfile --filter @hob/api...

FROM base AS build
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY --from=deps /app/apps/api/node_modules ./apps/api/node_modules
COPY --from=deps /app/packages/db/node_modules ./packages/db/node_modules
COPY --from=deps /app/packages/flow/node_modules ./packages/flow/node_modules
COPY . .
# Generate Prisma client then compile @hob/db, @hob/flow and the API
RUN cd packages/db && npx prisma generate && npx tsc
RUN cd packages/flow && npx tsc
RUN cd apps/api && pnpm build

FROM node:20-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production

# Prisma client + schema (needed for migrate deploy at startup)
COPY --from=build /app/packages/db/node_modules ./packages/db/node_modules
COPY --from=build /app/packages/db/dist ./packages/db/dist
COPY --from=build /app/packages/db/prisma ./packages/db/prisma
COPY --from=build /app/packages/db/package.json ./packages/db/package.json

# Flow engine
COPY --from=build /app/packages/flow/node_modules ./packages/flow/node_modules
COPY --from=build /app/packages/flow/dist ./packages/flow/dist
COPY --from=build /app/packages/flow/package.json ./packages/flow/package.json

# Compiled API + its node_modules
COPY --from=build /app/apps/api/dist ./apps/api/dist
COPY --from=build /app/apps/api/node_modules ./apps/api/node_modules
COPY --from=build /app/apps/api/package.json ./apps/api/package.json

# Root node_modules — contains @hob/db symlink → packages/db
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/package.json ./package.json

EXPOSE 3001
# Run migrations then start the server
CMD ["sh", "-c", "cd /app/packages/db && npx prisma migrate deploy && node /app/apps/api/dist/index.js"]
