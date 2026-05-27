# ArrowFin – Technical Test Submission

## Background

### Stack Ratings

| Technology | Rating | Notes |
|---|---|---|
| TypeScript | 5 | Daily driver across frontend and backend |
| PostgreSQL | 5 | Production experience with complex queries, indexes, transactions |
| JWT / Auth | 4 | HS256, RS256, refresh flows, multi-tenant claims |
| WebSockets | 4 | Real-time features with Socket.IO and native WS |
| Multi-tenant data isolation | 4 | Tenant-scoped schemas and row-level isolation in production |
| Tailwind CSS | 3 | Shipped production UIs, comfortable with the utility model |
| Next.js | 2 | Closest mental model is Angular — still learning App Router nuances |
| NestJS | 2 | Angular background made the module/DI system click fast |
| Prisma | 2 | Wrote schema, migrations, and queries from scratch here |

### Five Short Answers

**1. What part of the stack are you strongest with?**
TypeScript and PostgreSQL. I've worked across Node, React, Angular, WebSockets, JWT, and multi-tenant systems long enough that the concepts travel well between frameworks. Picking up NestJS and Prisma here was mostly about learning conventions, not relearning fundamentals.

**2. What part would be the steepest learning curve?**
Adapting to an existing codebase with decisions already baked in. I'm used to it — there's always a discovery period where I find things that surprise me, which I genuinely enjoy because I learn a lot from it. Next.js App Router still has rough edges I haven't hit yet.

**3. Any tech not in this stack you consider a core strength?**
Angular. More structured than Next.js for large teams — the DI system, module boundaries, and opinionated patterns reduce ambiguity at scale. That said, Next.js is more flexible and the ecosystem is bigger. Not attached to Angular as a preference, just honest that it's where I have the most production depth.

**4. What kind of work do you most want to do day-to-day?**
Work that makes me think — new algorithms, unfamiliar problems, systems where a wrong call has real consequences. I want to keep growing. If I already know everything about my job, I'm in the wrong job.

**5. What do you most want to avoid?**
Getting stuck. A routine where every day is the same problem and the learning stops. That's the fastest way for me to check out.

---

## LLM Usage

I used **Claude** throughout this build. Specifically:

- **Architecture scaffolding** — the hexagonal structure per feature, port/adapter splits, and Clean Architecture layers on the frontend were generated with Claude. The pattern is one I know and would have landed in the same place; the speed was in skipping the boilerplate.
- **NestJS and Prisma specifics** — I used Claude to navigate the module system, decorators, and Prisma query API. I understood what came out and reviewed every decision, but I wouldn't have written the NestJS wiring from memory alone.
- **Test suites** — generated with Claude, then read through for correctness. The FIFO unit tests and WebSocket integration tests cover the cases I would have written.
- **READMEs** — drafted by Claude, shaped by me.
- **Bug fixes** — two real bugs found and fixed during the build: `"module": "nodenext"` in tsconfig breaking the `instanceof` check on NestJS decorators at runtime, and a mismatched `@ApiBearerAuth()` scheme name causing Swagger to silently drop the token. Claude identified root causes; I validated them.

**What I'd change if I'd written it myself:**

Most of the logic and structure aligns with how I would have done it. Things I'd revisit:

- Some naming is more verbose than I'd choose (`handleSocketUpdate`, `applySocketUpdate` — I'd collapse those).
- The `dev-tools` module wouldn't exist in a real submission. It's there to demonstrate the end-to-end WebSocket flow, which serves the test, but in production this would be an internal seed script, not an authenticated HTTP endpoint.
- `useTradeSocket` has more abstraction than a 2-hour build strictly needs. It's correct, just over-engineered for the scope.
- The account balance doesn't update when fills arrive. For a futures/margin account this is intentional (balance = fixed equity, P&L tracked separately). For a cash equity account it would need to. I'd have scoped and documented that decision more explicitly from the start.

---

## What Was Built

A full-stack real-time trading dashboard:

- **`POST /auth/login`** — issues a 15-minute JWT with trader + broker + account claims
- **`GET /snapshot/:accountId`** — computes a daily snapshot: FIFO P&L matching, open positions, risk score (0–100), account balance
- **`POST /dev-tools/fills`** — simulates a fill, persists it, recomputes the snapshot, pushes a `snapshot:update` WebSocket event
- **`/trading` WebSocket namespace** — tenant-scoped rooms (`broker:{id}:account:{id}`), JWT auth on handshake, real-time fill notifications

Security decisions: `brokerId` as tenant key in every query, 403 (not 404) on IDOR attempts, token in `socket.handshake.auth` (not query params), `alg` locked to HS256, PII excluded from all logs and API responses.

30 tests: FIFO edge cases, IDOR prevention, PII exclusion, WebSocket tenant isolation using real `socket.io-client` connections.

## What I'd Have Done With More Time

- **Balance update on fill** — decide and implement the cash vs margin model explicitly, update `account.balance` on realized position closes
- **Refresh token flow** — 15-minute JWT expiry is aggressive for a live dashboard; silent refresh or longer-lived session would be next
- **Live position prices** — `PositionsTable` shows a mock market price; connecting a real or simulated price feed via WebSocket would make unrealized P&L live
- **Rate limiting** — `POST /dev-tools/fills` has none; first thing to abuse in a real system
- **Frontend tests** — `useSnapshot` and `useTradeSocket` are structured for testability but have no tests yet

## Running It

```bash
# Backend
cd backend
cp .env.example .env          # fill DATABASE_URL and JWT_SECRET
npx prisma migrate dev
npm run seed
npm run start:dev             # http://localhost:3001
                              # Swagger: http://localhost:3001/api

# Frontend
cd frontend
cp .env.example .env.local    # NEXT_PUBLIC_API_URL=http://localhost:3001
npm run dev                   # http://localhost:3000
```

Test accounts (from seed):

| Trader ID | Account ID | Broker |
|---|---|---|
| T-001 | ACC-1001 | BRK-ARWP |
| T-004 | ACC-1005 | BRK-PROP1 |
