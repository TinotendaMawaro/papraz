# Papraz — Farm Operating System

A mobile-first Farm Business Operating System. The first module, **Livestock**, is a
full dairy-herd manager: individual animal records, automatic reproduction/lifecycle
scheduling, and a notification engine — with role-based access (Manager edits; CEO &
Viewer are read-only).

## Stack

- **Next.js 15** (App Router, React 19) + TypeScript
- **TiDB Cloud** (MySQL-compatible) via **Prisma**
- **Auth.js v5** (credentials login, JWT sessions, roles)
- Hand-built CSS design system (light + dark, phone-shaped app shell)

## Getting started

```bash
npm install
cp .env.example .env     # then fill in DATABASE_URL and AUTH_SECRET
npm run db:push          # create tables in TiDB
npm run db:seed          # seed one farm, 3 users, sample herd
npm run dev              # http://localhost:3000
```

> `.env` is git-ignored. **Never commit real credentials** — this repo has a public remote.

### Environment

| Var | What |
| --- | --- |
| `DATABASE_URL` | `mysql://USER:PASS@HOST:4000/papraz?sslaccept=strict` |
| `AUTH_SECRET` | `node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"` |
| `AUTH_TRUST_HOST` | `true` |

## Demo accounts (password `papraz123`)

| Email | Role | Can edit? |
| --- | --- | --- |
| `manager@papraz.farm` | Farm Manager | ✅ records events, adds animals |
| `ceo@papraz.farm` | Owner / CEO | 👁 read-only |
| `viewer@papraz.farm` | Team Viewer | 👁 read-only |

## What the Livestock module does

- **Groups**: milking, dry, in-calf heifers, bulling heifers, heifers <1yr, bull calves, bulls — with a monthly census.
- **Reproduction automation** from one AI date: heat watch (+21d), 45-day & 180-day PD checks, dry-off (−60), steam-up (−14), expected calving (+283). Positive PD confirms & schedules; open PD restarts the cycle.
- **Calving** records the true date, auto-creates the calf, and schedules its dehorning (day 10 paste / 4-week hot iron), birth registration (1 month) and weaning (12 weeks).
- **Alerts engine** turns all of the above into a prioritised feed + calendar.

## Project layout

```
prisma/schema.prisma   data model (Farm, User, Animal, PdRecord, Event, Census)
prisma/seed.ts         demo data
src/auth.ts            Auth.js config (credentials + roles)
src/lib/livestock.ts   pure domain logic (dates, derive, alerts) — shared client/server
src/lib/actions.ts     server actions (role-gated mutations)
src/lib/data.ts        DB → DTO mapping
src/components/Papraz.tsx   the whole app UI (client)
```

## Scripts

`npm run dev` · `npm run build` · `npm run db:push` · `npm run db:seed` · `npm run db:studio`
