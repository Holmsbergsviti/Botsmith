# House of Bots

**House of Bots** is a no-code platform for building, hosting, and managing Telegram bots — all from a beautiful web dashboard. Connect your bot token, design the conversation in the visual flow builder, go live in minutes.

## Flow builder

Each bot has a visual flow (`/bots/:id/flow`) made of blocks connected by arrows:

| Block | What it does |
|-------|--------------|
| Start | Entry point, triggered by a `/command` (`/start` deep-link params land in `{{start_param}}`) |
| Message | Sends text; menu buttons branch the flow, link buttons open a URL |
| Question | Asks something and saves the answer (text, number, email or phone, validated) |
| Condition | Branches on a saved answer (equals, contains, exists, greater/less than) |
| Save form | Stores collected answers as a submission (viewable and exportable as CSV) |
| Payment | Sends a Telegram Stars invoice; the `paid` arrow runs after payment |
| End | Ends the conversation |

Messages can use `{{first_name}}`, `{{username}}` and any saved answer like `{{email}}`.
Edits are saved as a draft; the bot runs the last **published** version. A published flow
takes priority over the simple `/command` replies, which still work as a fallback.

The flow format and the conversation engine live in `packages/flow` (`@hob/flow`), a pure
module shared by the API and the editor (`pnpm --filter @hob/flow test`).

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
pnpm --filter @hob/db db:seed

# 6. Build shared packages once (dev also does this automatically)
pnpm build --filter @hob/db --filter @hob/flow

# 7. Start dev servers (api on :3001, web on :5173)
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

Activation also registers a random webhook secret; the API rejects webhook calls that don't carry it.
Bots activated before this was added must be paused and activated once more.

---

## Project Structure

```
/
├── apps/
│   ├── api/          # Fastify + TypeScript REST API (port 3001)
│   └── web/          # React + Vite + Tailwind frontend (port 5173)
├── packages/
│   ├── db/           # @hob/db — Prisma schema, migrations, client, seed
│   └── flow/         # @hob/flow — flow schema + conversation engine (tested)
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
| GET/PUT | `/api/bots/:id/flow` | Read / save the flow draft |
| POST | `/api/bots/:id/flow/publish` | Make the draft live |
| GET | `/api/bots/:id/submissions` | Form submissions (`?form=`, `?format=csv`) |
| GET | `/api/bots/:id/payments` | Telegram Stars payments |
| POST | `/webhook/:botId` | Telegram webhook receiver |

---

## Tiers (MVP)

| Tier | Bots | Price |
|------|------|-------|
| Guest | 1 | Free |
| Resident | 5 | ~$12/mo |
| Noble | Unlimited | ~$59/mo |

---

## Deploying — Free, No Credit Card

Three services, all permanently free with no card required:

| Service | Role | Sign up |
|---|---|---|
| [Neon](https://neon.tech) | PostgreSQL database | GitHub login |
| [Koyeb](https://koyeb.com) | Fastify API (Docker) | GitHub login |
| [Vercel](https://vercel.com) | React frontend | GitHub login |

---

### Step 1 — Database (Neon)

1. Go to [neon.tech](https://neon.tech) → **Sign up with GitHub** → **Create project** → name it `houseofbots`
2. Copy the **Connection string** (looks like `postgresql://user:pass@ep-xxx.neon.tech/neondb?sslmode=require`)
3. Keep it handy — you'll paste it as `DATABASE_URL` in the next step

---

### Step 2 — API (Koyeb)

1. Go to [koyeb.com](https://koyeb.com) → **Sign up with GitHub**
2. **Create App** → **Docker** → connect your GitHub repo
3. Set:
   - **Dockerfile path**: `apps/api/Dockerfile`
   - **Docker context**: `/` (repo root)
   - **Port**: `3001`
4. Add environment variables:
   ```
   NODE_ENV        = production
   DATABASE_URL    = <your Neon connection string>
   JWT_SECRET      = <random 32-char string>
   ENCRYPTION_KEY  = <random 32-char string>
   API_URL         = https://<your-koyeb-app>.koyeb.app
   PORT            = 3001
   ```
   > For `JWT_SECRET` and `ENCRYPTION_KEY`, generate random values at [randomkeygen.com](https://randomkeygen.com) (use "256-bit WEP Keys").
   
   > For `API_URL`: Koyeb shows you the public URL before you finish creating the app — use that.

5. Deploy. The API runs `prisma migrate deploy` on startup automatically.
   If your database was created earlier with `prisma db push` (before migrations were committed),
   mark the baseline as applied once: `DATABASE_URL=... npx prisma migrate resolve --applied 20261013000000_init`
   from `packages/db`.

**Seed the templates** (one-time, from your local machine):
```bash
DATABASE_URL="postgresql://..." pnpm --filter @hob/db db:seed
```

---

### Step 3 — Frontend (Vercel)

1. Go to [vercel.com](https://vercel.com) → **Sign up with GitHub**
2. **Add New Project** → import your GitHub repo
3. Set the **Root Directory** to `apps/web`
4. Framework preset: **Vite**
5. Add one environment variable:
   ```
   VITE_API_URL = https://<your-koyeb-app>.koyeb.app
   ```
6. Deploy — Vercel auto-detects Vite and runs `pnpm build`

Your frontend is live at `https://houseofbots.vercel.app` (or a custom domain).

---

### Auto-deploys

Both Koyeb and Vercel redeploy automatically on every push to `main`. 🎉

---

## License

MIT
