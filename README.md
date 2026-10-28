# Botsmith

**Botsmith** is a no-code platform for building, hosting, and managing Telegram bots — all from a beautiful web dashboard. Connect your bot token, design the conversation in the visual flow builder, go live in minutes.

## Flow builder

Each bot has a visual flow (`/bots/:id/flow`) made of blocks connected by arrows:

| Block | What it does |
|-------|--------------|
| Start | Entry point, triggered by a `/command` (`/start` deep-link params land in `{{start_param}}`) |
| Message | Sends text; menu buttons branch the flow, link buttons open a URL |
| Question | Asks something and saves the answer (text, number, email or phone, validated) |
| Condition | Branches on a saved answer (equals, contains, exists, greater/less than) |
| Save form | Stores collected answers as a submission (viewable and exportable as CSV) |
| Get data from an API | Calls a public https API (GET or POST, with headers and a JSON body that can use `{{variables}}`), saves values from the JSON answer by path (`items.0.name`) plus `{{response_status}}`, then follows *worked* or *failed*. 5-second timeout, no redirects; the editor's test chat makes the call for real through `POST /api/bots/:id/flow/test-request` |
| Payment | Sends a Telegram Stars invoice; the `paid` arrow runs after payment |
| Choose language | Defines the bot's languages (first = main) and sets `{{lang}}`; messages, questions, quizzes and buttons carry `translations`, and people who haven't picked get their Telegram `language_code` when it's one of them |
| Paid membership | Monthly Telegram Stars subscription (`subscription_period` 30 days); invites members to a private chat and removes them when renewals stop |
| Quiz question | Multiple choice with a right answer; keeps `{{score}}` and `{{quiz_total}}` (the first question can reset them) |
| End | Ends the conversation |

Messages can use `{{first_name}}`, `{{username}}` and any saved answer like `{{email}}`.
Edits are saved as a draft; the bot runs the last **published** version. The last 20 published versions
are kept (`FlowVersion`); *Published versions* in the editor puts an earlier one back on the canvas to publish again. A published flow
takes priority over the simple `/command` replies, which still work as a fallback.

Other builder features: a **Test chat** that runs the bot in the editor, starter **templates**,
pictures in messages, buttons shown **as a keyboard** (an app-like menu under the message box),
link buttons that open **inside Telegram** as a Mini App, and command descriptions that fill
Telegram's "/" menu when you publish.

## Botsmith bot (make bots from Telegram)

Set `BUILDER_BOT_TOKEN` to the token of your own Botsmith bot (create it with @BotFather).
On start the API points that bot's webhook at `/webhook/builder` and sets its commands and
menu button. People then:

- send it a bot token to create and switch on a bot,
- use `/mybots` to switch bots on/off, see stats, and open the builder or inbox,
- open the dashboard as a Mini App (`/tg`), signed in by Telegram (`POST /api/auth/telegram`
  verifies the Mini App `initData`); accounts made this way have no email until the person
  adds one with a password on the Account page.

Owner alerts go through the Botsmith bot for these accounts.

## Growth and support tools

- **Broadcasts** (`/bots/:id/broadcasts`): message everyone, or only people with a tag. Sent in
  batches of 100 that the dashboard (while open) and the scheduler drive, so it works on serverless hosting.
  Each batch goes out 20 messages at a time, one wave a second, under Telegram's ~30 per second limit:
  about 1,200 a minute with the dashboard open, about 400 a minute from the scheduler alone.
- **Inbox** (`/bots/:id/inbox`): read every conversation and reply as a person. A *Talk to a
  human* block pauses the bot for that person until you press *Resume bot*.
- **Notifications**: send `/admin <code>` (shown on the bot page) to your bot from your own
  Telegram, and *Notify me* blocks, hand-offs and Mini App orders will message you there.
- More flow blocks: **Tag person**, **Send to webhook** (public https URLs only), **Random split**,
  and **keyword triggers** on Command blocks for FAQ-style auto-replies.

## Scheduling

A **Wait** block pauses a conversation and continues it later (follow-ups). Broadcasts can be
scheduled or repeat daily/weekly. A scheduler runs every minute: on Netlify it's the
`scheduler` scheduled function (see `netlify.toml`); self-hosted, the API runs it on a timer
(`SCHEDULER_INTERVAL_MS`, default 60000). It also finishes broadcasts whose dashboard tab was closed.

## Channel posting

`/bots/:id/channels`: connect channels (the bot must be an admin; the bot also tracks being
added/removed through `my_chat_member` updates), then post now, schedule, or repeat. Posts can
carry emoji vote buttons (one vote per person, counts update live) and link buttons whose
clicks are counted through `/r/:postId/:index`. Telegram doesn't give bots channel view counts,
so views aren't shown.

## Group tools

Add the bot to a group as an admin (with "Delete messages" and "Ban users") and it appears on the bot's **Groups** page. Per group you can turn on:

- **Welcome message** with `{{first_name}}` and `{{group}}`
- **Newcomer check**: new members are muted until they press a button; anyone who doesn't press it in time is removed (a `CAPTCHA_TIMEOUT` job run by the scheduler)
- **Spam filters**: delete links, forwarded messages and blocked words (admins are exempt)
- **Warnings**: breaking a filter gives a warning; at the limit the person is muted for 24 hours or removed
- **Commands**: `/rules` for everyone; admins reply to a message with `/warn`, `/unwarn`, `/mute`, `/unmute` or `/ban`

## Giveaways, referrals and join requests

- **Giveaways** (`/bots/:id/growth`): posted to a connected channel or group with a Join button (members only). At the end time the scheduler draws random winners, skipping anyone who has left, announces them in the chat, messages them and alerts the owner. Owners can also draw early or cancel.
- **Referrals**: `/start r<telegram id>` records who invited a new person. Flows can use `{{ref_link}}` and `{{referrals}}`, and "Check an answer" on `referrals` to reward people. The Growth page shows a leaderboard.
- **Must join channel** flow block: checks membership with `getChatMember` (the bot must be an admin of the channel) and shows Join / "I've joined" buttons until the person is in.
- **Join requests**: per group or channel, auto-approve `chat_join_request` updates and/or send the person a private message.

## Inline answers

`/bots/:id/inline`: answers people can send from any chat by typing `@yourbot words`. Every typed word must appear in the answer's title, description or text; with nothing typed, all answers plus a "Share" result are offered. The owner turns inline mode on in @BotFather with `/setinline`.

## Analytics

`/bots/:id/analytics`: new people, active people, messages and Stars per day (UTC) over 7, 30 or 90 days, plus how many times each flow block ran. The engine reports the blocks each event passes through and the runtime adds them to `BlockStat` (one row per block per day).

## AI answers

`/bots/:id/ai` (Grow plan only): the owner writes about their business and turns AI answers on. Text messages that the flow, commands and keywords don't handle get an answer from Claude (default `claude-haiku-5-5`, thinking off, low effort) through the official `@anthropic-ai/sdk`, using only that text and the last few messages of the conversation. Chats handed to a person are never answered by AI.

- Answers on Botsmith's key (`ANTHROPIC_API_KEY`) are billed: 300 a month included on Grow, then $1 per 1,000. Each answer stores its real `aiInputTokens` / `aiOutputTokens` on the message, so the margin can be checked. On Claude Haiku 5.5 ($0.10 / $0.50 per million tokens) an answer costs roughly $0.0002 to $0.0006.
- Owners can add their own key on the page instead (stored encrypted, never returned); Anthropic bills them directly and Botsmith charges nothing for AI.
- Safety cap: 2,000 billed answers per bot per day.
- `AI_MODEL` overrides the model; `ANTHROPIC_BASE_URL` points the SDK at a test server.

## Mini App builder

Each bot can also have a **Mini App** (`/bots/:id/app`): a page that opens inside Telegram,
built from blocks: header, text, picture, gallery, video (YouTube, Vimeo or a file), feature
list, FAQ, divider, product (paid in Telegram Stars), form, price list / hours, contact card,
reviews, button, countdown, goal bar and leaderboard. 21 templates cover shops, cafés, events,
courses, rentals and more. **Save draft** keeps changes in the builder; **Publish** makes them
live. Botsmith serves it at `/app/:botId`; publishing adds a button next
to the bot's message box that opens it. Form posts and purchases are only accepted with
Telegram-signed `initData`. Goal bars and leaderboards count Stars paid inside the app.

The flow format and the conversation engine live in `packages/flow` (`@hob/flow`), a pure
module shared by the API and the editor (`pnpm --filter @hob/flow test`).

## Security

- Bot tokens are encrypted at rest with `ENCRYPTION_KEY` (`apps/api/src/lib/crypto.ts`).
- Each activated bot registers a random webhook secret; `/webhook/:botId` rejects calls without it.
- Mini App form posts and purchases are accepted only with Telegram-signed `initData`.
- *Send to webhook* blocks only call public https URLs.

## Error reports

With `SENTRY_DSN` set, every error the API logs (failed requests, webhook handler errors, scheduler failures)
is sent to [Sentry](https://sentry.io) or a Sentry-compatible service such as GlitchTip. With `VITE_SENTRY_DSN`
set at build time, the dashboard and Mini Apps report crashes too. No SDK: `packages/flow/src/errorReport.ts`
builds the reports, at most one per distinct error a minute. A screen that crashes shows a Reload button
instead of a blank page.

## Forgot password

*Forgot password?* on the login page sends a link that works for one hour and only once (it carries a
fingerprint of the current password, `apps/api/src/lib/resetCode.ts`). It goes by email through
[Resend](https://resend.com) when `RESEND_API_KEY` and `EMAIL_FROM` are set, and through the Botsmith bot
when the account has Telegram connected. Choosing the new password signs out every other device. With
neither email nor the Botsmith bot set up, the page says reset isn't available.

## Terms and privacy

`/terms` and `/privacy` are rendered from `apps/web/src/content/legal.ts`. Before launch, fill in `LEGAL`
(who runs Botsmith, a contact email and the governing law) and bump `updated` whenever the text changes.
Sign-up requires ticking the agreement (`acceptTerms`), stored as `User.termsAcceptedAt`.

## Languages (English and Russian)

The dashboard, builders, Mini Apps and public pages can be shown in English or Russian (EN / RU in the
top bar; the choice is saved in the browser, and Russian, Belarusian or Kazakh browsers start in Russian).

- Write visible text in English inside `t('...')` from `useT()` (`apps/web/src/i18n`). Placeholders:
  `t('Hi {name}', { name })`; Russian plural forms are split with `|` and picked by a numeric `count`.
- Add the Russian to the matching file in `apps/web/src/i18n/ru/`. `pnpm --filter @hob/web test` fails if a
  `t('...')` string, a block name, a template text, a plan text or a What's new entry has no Russian.
- English messages from the API are translated in the axios client; ones that carry values are matched by
  pattern in `MESSAGE_PATTERNS` (`i18n/index.tsx`).
- Loading a bot or Mini App template translates its texts (`components/flow/localize.ts`,
  `components/miniapp/localize.ts`), because they become the owner's bot.
- The Russian terms and privacy policy are in `apps/web/src/content/legal.ru.ts`; change them together with `legal.ts`.

## Tech stack

TypeScript · Fastify · React + Vite + Tailwind · Prisma + PostgreSQL (Supabase) · Turborepo + pnpm ·
Netlify Functions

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
git clone https://github.com/Holmsbergsviti/Botsmither.git
cd Botsmither

# 2. Configure environment
cp .env.example .env
# Edit .env — set JWT_SECRET, ENCRYPTION_KEY, API_URL, and DIRECT_URL
# (DIRECT_URL is used for migrations; locally it is the same as DATABASE_URL)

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

## Practice bots

People without a bot token can press **Try without a bot** (dashboard or New bot page). That makes a
practice bot (`Bot.isDemo`) with a placeholder token: the flow and Mini App builders and the test chat
work, while anything that talks to Telegram (activate, broadcasts, channels, giveaways, inbox replies)
answers "Connect your Telegram bot first". `POST /api/bots/:id/connect` with a real token turns it into a
normal bot, sets the webhook and applies the published flow's commands and Mini App button.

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

## Plans

Pricing lives in `packages/flow/src/plans.ts`, shared by the website and the API. "People" means different Telegram accounts that messaged, tapped or paid any of the owner's bots in the last 30 days (`BotUser.lastSeenAt`).

| | Free | Grow |
|---|---|---|
| People a month | up to 50 | unlimited |
| Price | $0 | $4.99 includes 500 people, then per 1,000 extra: $5 (to 5k), $3 (to 25k), $2 (to 100k), $1 (beyond) |
| Share of Stars earned | 5% | 2% |
| Bots | 1 | unlimited |
| AI answers | none | 300 a month included, then $1 per 1,000 (no charge with the owner's own Anthropic key) |

Examples on Grow: 5,000 people $27.49, 25,000 $87.49, 100,000 $237.49; the price per person falls from 1¢ to about 0.24¢. Telegram pays Stars to the owner's bot, so the sales share is added to the monthly bill (estimated at $0.013 per Star) using the recorded `Payment` rows.

- Free owners get a Telegram message at 80% and 100% of their people (hourly check, once per level per month).
- `PLAN_LIMITS_ENFORCED=true` makes Free bots stop taking on *new* people past 50; people already active that month keep being served. Leave it off until plans can be bought.
- Free bots' simple `/command` replies end with "Powered by Botsmith".
- Free bots nobody has used or edited for 30 days are paused (with a warning 7 days before).

### Billing (Lemon Squeezy)

Lemon Squeezy is the merchant of record (it handles tax and works for sellers in Serbia). Every account that sells or is on Grow keeps a card on file through a Lemon Squeezy subscription; Botsmith works out the bill itself (`estimateBill`) and reports it in cents each hour.

- **Selling needs a card on file.** Telegram pays Stars straight to the owner's bot, so the sales share can only be collected from a saved card. Without one, Take payment and Paid membership blocks and Mini App products show customers "payments aren't available right now", the owner gets a Telegram message (at most once a day), and publishing warns about it.
- If the card fails for good (`unpaid` / `expired`), selling stops and the account drops to Free.

Setup in Lemon Squeezy:
1. Create a product **Botsmith usage** with one subscription variant: **usage-based**, $0.01 per unit, billed monthly, usage aggregation **"Most recent usage during a period"** (the API reports the period-to-date total with `action: set`).
2. Settings → Webhooks: URL `https://<your-site>/api/billing/webhook`, a signing secret, and all `subscription_*` events.
3. Settings → API: create a key.
4. Netlify env vars: `LEMONSQUEEZY_API_KEY`, `LEMONSQUEEZY_STORE_ID`, `LEMONSQUEEZY_VARIANT_ID`, `LEMONSQUEEZY_WEBHOOK_SECRET`. Without them billing is off: nothing is charged and selling isn't gated (handy for local development).

---

## Deploying — Supabase + Netlify

One Netlify site serves both the dashboard and the API (as a Netlify Function, configured in
`netlify.toml`). The database is Supabase Postgres. Both have free tiers.

### Step 1 — Database (Supabase)

1. Create a project at [supabase.com](https://supabase.com) (pick a region near your users and save the database password).
2. Click **Connect** at the top of the project and copy two connection strings:
   - **Transaction pooler** (port `6543`) → this is `DATABASE_URL`. Append `?pgbouncer=true&connection_limit=1`.
   - **Session pooler** (port `5432`) → this is `DIRECT_URL` (used only to run migrations during the build).

### Step 2 — Site (Netlify)

1. In Netlify: **Add new project → Import an existing project** → pick this GitHub repo.
2. If Netlify asks which package to deploy, choose **@hob/web** (`apps/web`). Leave the base directory as the repo root;
   build command, publish folder and functions all come from `netlify.toml`.
3. Under **Site configuration → Environment variables** add:
   ```
   DATABASE_URL    = <Supabase transaction pooler URL>?pgbouncer=true&connection_limit=1
   DIRECT_URL      = <Supabase session pooler URL>
   JWT_SECRET      = <random string, 32+ chars>
   ENCRYPTION_KEY  = <random string, 32+ chars>   # never change it later: it decrypts stored bot tokens
   API_URL         = https://<your-site>.netlify.app
   NODE_ENV        = production
   BUILDER_BOT_TOKEN = <token of your Botsmith bot from @BotFather>   # optional, turns on the Botsmith bot
   ANTHROPIC_API_KEY = <your Anthropic API key>   # optional, turns on AI answers for Grow bots
   RESEND_API_KEY  = <Resend API key>              # optional, emails "forgot password" links
   EMAIL_FROM      = Botsmith <hello@yourdomain.com>   # a sender on a domain verified in Resend
   SENTRY_DSN      = <Sentry DSN>                  # optional, reports API, webhook and scheduler errors
   VITE_SENTRY_DSN = <Sentry DSN>                  # optional, reports dashboard and Mini App crashes (can be the same)
   VITE_PLAUSIBLE_DOMAIN = botsmither.netlify.app  # optional, counts visitors with Plausible (no cookies)
   ```
   (Optional: `WEB_URL` if the dashboard is on a different address than the API; Mini App links use it.)
   Generate random values with `openssl rand -hex 32`.
4. Deploy. The build generates the Prisma client, builds everything and runs `prisma migrate deploy` against Supabase.
5. Optional, one time: seed the starter templates from your machine:
   ```bash
   DATABASE_URL="<session pooler URL>" DIRECT_URL="<session pooler URL>" pnpm --filter @hob/db db:seed
   ```

Open `https://<your-site>.netlify.app`, register, add a bot and click **Activate**. Telegram webhooks go to
`https://<your-site>.netlify.app/webhook/<botId>`. Every push to `main` redeploys.

Limits to know: Netlify Functions time out after 10 seconds (plenty for one Telegram update), and the
bundled function is about 50 MB of the 250 MB allowed.

### Self-hosting with Docker

`docker-compose up` still runs Postgres, the API and the dashboard on your own server.

## License

MIT
