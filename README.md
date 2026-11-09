# Money Wise

A budgeting app with an AI money coach. Most budgeting apps stop at charts. Money Wise also tells you what the numbers mean and what to do next:

> You spent 32% more on food delivery this month than last month, mostly on weekday nights. Cooking 2 of those dinners a week would save about ₱2,000/month, enough to hit your laptop goal 3 weeks earlier.

Built for students and young professionals living on an allowance or a first salary.

## Features

**Foundation**
- Sign up, log in, secure sessions (bcrypt password hashes, signed httpOnly session cookie, rate-limited login)
- Income and expenses with amount, category, date and note; edit, delete, filter, search
- Default categories plus your own (unused ones are deleted, used ones archived so history stays intact)
- Dashboard: monthly totals with month-over-month change, spending by category, spending pace vs last month, 6-month income vs expenses
- Monthly budgets per category with progress bars ("Food: ₱6,200 / ₱8,000")

**Goals and habits**
- Savings goals with progress, your saving pace, a projected finish date and the monthly amount needed to hit the deadline
- Recurring transactions (allowance, salary, rent, subscriptions) that log themselves
- Alerts: "You've used 85% of your Food budget, and it's only the 18th", spending pace, bills due soon, goals falling behind
- Subscription detector: flags charges that repeat monthly at about the same amount but aren't tracked

**The coach**
- Monthly insight report: headline, wins, watch-outs, next steps and a challenge
- Chat with your finances: "Can I afford a ₱3,000 concert ticket this month?", "Where did my money go last week?" Works for free without AI (see [Free mode](#free-mode-no-ai-no-cost))
- Smart quick add: type `Jollibee 189` and it's logged as ₱189 under Food
- Unusual-expense detection: "This ₱4,500 Shopping expense is 9.7x your usual. Was this planned?"
- Personalized challenges sized from your own spending ("Cook 2 of your delivery meals each week: save about ₱2,100/month, New laptop about 10 weeks sooner")

**Extras**
- CSV export (all transactions or one month)
- Light, dark and system themes
- Display currency: PHP, USD, EUR, GBP, SGD, AUD, JPY, MYR, IDR (display only, no conversion)

## Free mode (no AI, no cost)

Money Wise works fully without an API key or any paid service:

- **Reports** are written by a rule-based writer from the same facts ([`src/lib/report.ts`](src/lib/report.ts)).
- **Quick add** categorizes with your past entries and keyword rules for local merchants and slang.
- **The coach chat** understands the common questions and answers them from your data ([`src/lib/coach-intents.ts`](src/lib/coach-intents.ts) and [`src/lib/basic-coach.ts`](src/lib/basic-coach.ts)):
  - "Can I afford ₱3,000 for a concert this month?"
  - "How much did I spend on transport in September?" / "...on food delivery last week?" / "...at Starbucks in the last 7 days?"
  - "Where did my money go last week?" and "What were my biggest expenses this month?"
  - "Which budget should I worry about?" and "Am I on track for my laptop goal?"
  - "Compare this month with last month" and "How am I doing this month?"

Free mode and AI mode use the same calculation code, so they always agree on the numbers. Connecting an API key only changes who writes the sentences. If the AI is connected but fails (no credit left, outage), the chat falls back to the free answer instead of showing an error.

## Getting started

Requires Node.js 20 or newer and a Postgres database. A free [Supabase](https://supabase.com) project works; see [DEPLOY.md](DEPLOY.md) for where to find its connection strings.

```bash
npm install
npm run setup   # creates .env, then asks for your database URLs if they're missing
npm run dev
```

`npm run setup` stops and tells you if `DATABASE_URL` or `DIRECT_URL` is still missing; paste them into `.env` and run it again. It then applies the migrations and creates the demo account.

Open http://localhost:3000. Sign up, or log in with the demo account: `demo@moneywise.test` / `moneywise-demo`. It has four months of data for a fresh graduate in Manila, with a laptop goal, rising food delivery, a forgotten iCloud subscription and one large purchase.

`npm run db:seed` resets the demo account at any time. Other accounts are not touched.

### Optional: turning on the AI coach

The AI adds AI-written reports, free-form chat and AI categorization for text the keyword rules don't know. It uses the paid Claude API (billed separately from a Claude.ai subscription).

1. Get an API key from the [Claude Console](https://platform.claude.com/).
2. Run `npm run set-key` and paste it when asked (input is hidden), or put it in `.env` as `ANTHROPIC_API_KEY="sk-ant-..."`.
3. Restart `npm run dev`.

The coach uses `claude-opus-5-5` by default. Set `MONEYWISE_AI_MODEL="claude-haiku-5-5"` in `.env` to make it much cheaper. Requests on supported models include the API's server-side refusal fallback, so a declined request is retried on a suitable model instead of failing.

## How the AI part works

The core rule is that **the LLM never does the math**. LLMs are bad at arithmetic and can invent numbers, so the work is split:

1. **Code computes the facts.** [`src/lib/analytics.ts`](src/lib/analytics.ts) is a pure, unit-tested engine: totals, month-over-month changes (mid-month it compares against the *same days* of last month), budget pace, goal projections, anomalies, subscriptions and challenge sizes.
2. **The AI gets a compact summary.** [`factsForAI`](src/lib/facts.ts) turns that into JSON like `{ food_delivery: { orders: 10, change_pct: 54 }, goals: [{ goal: "New laptop", remaining: 18000 }] }`.
3. **The AI turns facts into advice.** [`src/lib/ai/insights.ts`](src/lib/ai/insights.ts) asks Claude for a report in a fixed JSON schema (structured outputs) and tells it to quote only numbers from the facts.
4. **The output is checked.** [`src/lib/grounding.ts`](src/lib/grounding.ts) extracts every figure from the report and verifies it against the facts. The insights page shows "All 9 figures match your data", or lists any it couldn't verify.

**Chat uses tool calling.** When you ask "How much did I spend on transport in September?", Claude calls `get_spending(start_date, end_date, category)` and the backend runs it against your data ([`src/lib/ai/chat.ts`](src/lib/ai/chat.ts)). Tools: `get_spending`, `list_transactions`, `get_budget_status`, `get_goals`, `check_affordability`, `compare_months`. Each tool only ever sees the signed-in user's data. "Can I afford it?" is computed in [`src/lib/affordability.ts`](src/lib/affordability.ts): income so far, upcoming recurring bills and income, expected everyday spending for the rest of the month, usual goal savings and the category budget. Claude explains the verdict; it doesn't compute it.

**Smart categorization tries the cheapest signal first** ([`src/lib/smart-categorize.ts`](src/lib/smart-categorize.ts)):
1. how you categorized the same merchant before,
2. keyword rules for local merchants and slang (`jollibee`, `grabfood`, `sweldo`, `baon`),
3. Claude, only for text the rules don't recognize,
4. "Other".

## Tech stack

| Layer | Choice |
|---|---|
| App | Next.js 16 (App Router, server actions), React 19, TypeScript |
| Styling | Tailwind CSS 4 with light/dark design tokens |
| Charts | Recharts |
| Database | Prisma 6 with PostgreSQL (Supabase), versioned migrations in `prisma/migrations` |
| Auth | Email + password, bcrypt, HS256 JWT session cookie (`jose`) |
| AI | Claude API via `@anthropic-ai/sdk` (structured outputs, tool runner) |
| Tests | Vitest |

Money is stored as integer centavos, never floats.

## Project structure

```
prisma/
  schema.prisma          users, categories, transactions, budgets, goals, recurring rules, insights
  seed.ts                demo account
src/
  proxy.ts               redirects signed-out visitors to /login
  app/
    (auth)/              login, signup
    (app)/               dashboard, transactions, budgets, goals, recurring, coach, insights, settings
    actions/             server actions (all scoped to the signed-in user)
    api/chat             coach chat endpoint
    api/export           CSV export
  components/            UI, charts, forms, chat panel
  lib/
    analytics.ts         the facts engine (pure, tested)
    affordability.ts     "can I afford it?" math
    categorize.ts        quick-add parser and keyword rules
    facts.ts             loads data and builds month facts + the AI summary
    grounding.ts         checks AI figures against the facts
    report.ts            report schema + rule-based fallback writer
    ai/                  Claude client, insight writer, chat tools, AI categorizer
tests/                   unit tests for the engine, parser and grounding check
```

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Start the dev server |
| `npm run setup` | Create `.env`, apply migrations and create the demo account |
| `npm run set-key` | Save an Anthropic API key to `.env` (optional) |
| `npm run db:migrate` | Create a new migration after changing `prisma/schema.prisma` |
| `npm run db:seed` | Reset the demo account (refuses to run in production) |
| `npm run db:reset` | Wipe the whole database, reapply migrations and reseed |
| `npm test` | Run unit tests |
| `npm run typecheck` | Type-check |
| `npm run build` | Production build |

## Deploying (Vercel + Supabase)

Step-by-step instructions are in [DEPLOY.md](DEPLOY.md). In short: push the repo to GitHub, import it into Vercel, and set `DATABASE_URL`, `DIRECT_URL` and `SESSION_SECRET`. Vercel runs `npm run vercel-build`, which applies any pending migrations before building.

The login and AI rate limiters are in memory, which is fine for one instance. Move them to Redis (e.g. Upstash) if you scale out.

## Not built yet

- Receipt photo scanning
- Shared budgets for couples, roommates or families
- PDF export, currency conversion
- Password reset and email verification
- Streaming chat replies

## Disclaimer

Money Wise offers budgeting guidance, not licensed financial advice.
