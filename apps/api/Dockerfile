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
# node_modules is hoisted to the root (see pnpm-workspace.yaml), so copy the whole tree
COPY --from=deps /app ./
COPY . .
# Generate Prisma client then compile @hob/db, @hob/flow and the API
RUN cd packages/db && npx prisma generate && npx tsc
RUN cd packages/flow && npx tsc
RUN cd apps/api && pnpm build

FROM node:20-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production

# Built packages, Prisma schema/migrations (for migrate deploy at startup) and node_modules
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/package.json ./package.json
COPY --from=build /app/packages/db ./packages/db
COPY --from=build /app/packages/flow ./packages/flow
COPY --from=build /app/apps/api/dist ./apps/api/dist
COPY --from=build /app/apps/api/package.json ./apps/api/package.json

EXPOSE 3001
# Run migrations then start the server
CMD ["sh", "-c", "cd /app/packages/db && npx prisma migrate deploy && node /app/apps/api/dist/index.js"]
