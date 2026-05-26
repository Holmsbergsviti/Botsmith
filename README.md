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

## Deploying to Render

The repo includes a `render.yaml` blueprint — Render will create all services automatically.

### One-click deploy

1. Push this repo to GitHub (if not already there)
2. Go to [render.com](https://render.com) → **New** → **Blueprint**
3. Connect your GitHub repo — Render reads `render.yaml` and creates:
   - **houseofbots-db** — PostgreSQL database (free tier)
   - **houseofbots-api** — Fastify API (Docker, free tier)
   - **houseofbots-web** — React SPA (static site, free tier)

### After first deploy — set two env vars

**On `houseofbots-api`** (Render dashboard → service → Environment):
```
API_URL = https://houseofbots-api.onrender.com
```
This is the public URL Telegram calls for webhooks. Set it, then re-deploy the API.

**On `houseofbots-web`** (same place):
```
VITE_API_URL = https://houseofbots-api.onrender.com
```
This is baked in at build time. Set it, then trigger a manual deploy of the web service.

### Free tier note

Render's free web services **spin down after 15 minutes of inactivity**, which can cause Telegram webhook calls to time out. For production, upgrade the API to **Starter ($7/mo)** for always-on. Alternatively, use [UptimeRobot](https://uptimerobot.com) to ping `/health` every 5 minutes for free.

### Database migrations & seeding

Migrations run automatically on API startup (`prisma migrate deploy`). To seed the 5 templates, run locally with the Render `DATABASE_URL`:

```bash
# Get the external connection string from Render dashboard → houseofbots-db → Info
DATABASE_URL="postgresql://..." cd packages/db && npx ts-node prisma/seed.ts
```

---

## License

MIT
