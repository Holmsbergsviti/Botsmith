# House of Bots

**House of Bots** is a no-code platform for building, hosting, and managing Telegram bots — all from a beautiful web dashboard. Connect your bot token, define commands and responses, go live in minutes.

---

## Prerequisites

- [Node.js 18+](https://nodejs.org/)
- [pnpm](https://pnpm.io/) (`npm install -g pnpm`)
- [Docker & Docker Compose](https://docs.docker.com/compose/)
- A Telegram bot token (from [@BotFather](https://t.me/BotFather))

---

## Setup

```bash
# 1. Clone the repo
git clone https://github.com/Holmsbergsviti/HouseOfBots.git
cd HouseOfBots

# 2. Configure environment
cp .env.example .env
# Edit .env — set JWT_SECRET, ENCRYPTION_KEY, API_URL

# 3. Start the database
docker-compose up postgres -d

# 4. Install dependencies
pnpm install

# 5. Run database migrations and seed templates
pnpm db:migrate
cd packages/db && npx ts-node prisma/seed.ts && cd ../..

# 6. Start dev servers (api on :3001, web on :5173)
pnpm dev
```

---

## Connecting a Telegram Bot (local dev)

Telegram requires a public HTTPS URL for webhooks. Use [ngrok](https://ngrok.com/) to tunnel localhost:

```bash
ngrok http 3001
```

Copy the HTTPS forwarding URL and set it in `.env`:
```
API_URL=https://abc123.ngrok-free.app
```

Restart the API, then in the dashboard activate your bot — it will call `setWebhook` automatically.

---

## Project Structure

```
/
├── apps/
│   ├── api/          # Fastify + TypeScript REST API (port 3001)
│   └── web/          # React + Vite + Tailwind frontend (port 5173)
├── packages/
│   └── db/           # @hob/db — Prisma schema, client, seed
├── turbo.json        # Turborepo task pipeline
├── pnpm-workspace.yaml
├── docker-compose.yml
└── .env.example
```

### Key routes

| Method | Path | Description |
|--------|------|-------------|
| POST | `/api/auth/register` | Create account |
| POST | `/api/auth/login` | Login, get JWT |
| GET | `/api/auth/me` | Current user |
| GET | `/api/bots` | List user's bots |
| POST | `/api/bots` | Add a new bot |
| PATCH | `/api/bots/:id` | Update bot settings |
| POST | `/api/bots/:id/activate` | Set webhook + go live |
| POST | `/api/bots/:id/pause` | Remove webhook |
| GET | `/api/bots/:id/commands` | List commands |
| POST | `/api/bots/:id/commands` | Create command |
| GET | `/api/templates` | List templates |
| POST | `/api/bots/:id/apply-template` | Apply a template |
| POST | `/webhook/:botId` | Telegram webhook receiver |

---

## Tiers (MVP)

| Tier | Bots | Price |
|------|------|-------|
| Guest | 1 | Free |
| Resident | 5 | ~$12/mo |
| Noble | Unlimited | ~$59/mo |

---

## License

MIT
