# ArrowFin Frontend

Real-time trading dashboard for the multi-tenant ArrowFin platform. Built with Next.js 15, TanStack Query and Socket.IO.

## Stack

| Technology | Version | Role |
|---|---|---|
| Next.js | 15 | React framework (App Router) |
| TypeScript | 5 | Language |
| TanStack Query | 5 | Remote data cache and synchronization |
| Socket.IO Client | 4 | Real-time WebSocket client |
| React Hook Form | 7 | Form handling |
| Zod | 3 | Client-side schema validation |
| Tailwind CSS | 4 | Utility-first styling |
| Geist Font | — | Typography (Vercel) |

---

## Architecture

This frontend follows a **Clean Architecture** adapted to React/Next.js with **feature-based organization**. Each feature is a self-contained module: domain, infrastructure, hooks and components. Shared code lives in `shared/`.

```
frontend/
│
├── app/
│   ├── layout.tsx              # Root layout — imports QueryProvider from shared/providers/
│   ├── page.tsx                # Redirects to /login
│   ├── login/
│   │   └── page.tsx            # Thin page — renders features/auth/components/LoginForm
│   └── dashboard/
│       └── page.tsx            # Reads session, renders SnapshotWidget, handles logout
│
├── features/                   # Feature modules — each owns its domain and flow
│   │
│   ├── auth/
│   │   ├── domain/
│   │   │   ├── auth.entity.ts              # LoginPayload, LoginResponse
│   │   │   └── auth.repository.port.ts     # IAuthRepository port
│   │   ├── infrastructure/
│   │   │   └── http-auth.repository.ts     # POST /auth/login, singleton authRepository
│   │   ├── schemas/
│   │   │   └── login.schema.ts             # Zod: traderId T-\d+, accountId ACC-\d+
│   │   ├── hooks/
│   │   │   └── useLogin.ts                 # useMutation → JWT → sessionService.save → /dashboard
│   │   └── components/
│   │       └── LoginForm.tsx               # RHF + zodResolver, no local state
│   │
│   └── snapshot/
│       ├── domain/
│       │   ├── snapshot.entity.ts          # Position, Pnl, TraderSnapshot, FillEvent, SnapshotUpdatePayload
│       │   ├── snapshot.repository.port.ts # ISnapshotRepository port
│       │   └── socket.service.port.ts      # ISocketService port, SocketStatus, SocketHandlers
│       ├── infrastructure/
│       │   ├── http-snapshot.repository.ts # native fetch, throws AuthError on 401
│       │   └── socket-io.service.ts        # socket.io-client, token via auth option
│       ├── hooks/
│       │   ├── useSnapshot.ts              # useQuery: fetch snapshot, applySocketUpdate patches cache
│       │   └── useTradeSocket.ts           # Socket.IO lifecycle, onAuthError callback
│       └── components/
│           ├── SnapshotWidget.tsx          # Main container: orchestrates hooks and subcomponents
│           ├── RiskIndicator.tsx           # Score 0-100, color-coded (>75 red+pulse P0)
│           ├── PnlCard.tsx                 # Realized, unrealized, fees, net P&L
│           ├── PositionsTable.tsx          # Open positions table with L/S badge
│           ├── LiveBadge.tsx               # WS state: LIVE/CONNECTING/OFFLINE/WS ERROR
│           └── FillToast.tsx               # Slide-up toast for fills
│
└── shared/                     # Reusable code across features
    ├── domain/
    │   ├── errors.ts                       # AuthError extends Error — global instanceof checks
    │   ├── session.entity.ts               # AuthSession — created by auth, read by snapshot
    │   └── ports/
    │       └── session.service.port.ts     # ISessionService port
    ├── infrastructure/
    │   └── local-session.service.ts        # sessionStorage, decodeJwtClaims (Base64)
    ├── providers/
    │   └── QueryProvider.tsx               # QueryClient global: redirect on 401, retry:false for AuthError
    └── ui/
        ├── LoadingState.tsx                # Spinner while TanStack Query is loading
        ├── ErrorState.tsx                  # Error with "Retry" button
        └── EmptyState.tsx                  # Empty state (no positions, no fills)
```

---

## Why this structure

### Clean Architecture by features

Dependency rules flow inward: `Presentation → Feature Hooks → Feature Domain`. Infrastructure implements ports but does not depend on features. Shared functionality is explicit in `shared/`.

| Layer | Folder | Contains | Must NOT import |
|---|---|---|---|
| **Domain** | `features/*/domain/`, `shared/domain/` | Types, port interfaces, errors | Anything outside |
| **Infrastructure** | `features/*/infrastructure/`, `shared/infrastructure/` | `fetch`, `socket.io-client`, `sessionStorage` | Feature layer |
| **Features** | `features/*/hooks/`, `features/*/components/` | Hooks (use-cases), feature components, Zod schemas | Infrastructure directly — only via ports |
| **Presentation** | `app/` | Next.js pages (thin wrappers) | Only uses feature hooks and components |
| **Shared UI** | `shared/ui/` | Generic components without feature logic | Feature or domain code |

### Why domain lives inside each feature

Moving entities and ports inside their feature makes ownership explicit and reduces accidental coupling across the codebase.

---

## SOLID Principles (high level)

- SRP: small focused services and hooks (socket lifecycle, snapshot cache, session storage).
- OCP: swap implementations (fetch→axios, Socket.IO→native) by implementing ports.
- LSP/ISP/DIP: hooks depend on abstractions (ports), not concrete implementations.

---

## File highlights

- `app/layout.tsx`: root layout, QueryProvider and global metadata.
- `app/login/page.tsx`: thin page that renders the `LoginForm` feature.
- `app/dashboard/page.tsx`: mounts `SnapshotWidget`, reads session and handles redirects.

Feature and shared file descriptions are available in the project for quick reference.

---

## Data flow (summary)

1. User fills the login form
2. Zod validates `traderId` and `accountId` client-side
3. `useLogin` (useMutation) → POST `/auth/login` → JWT
4. `sessionService.save(session)` → `sessionStorage`
5. Redirect to `/dashboard`
6. `useSnapshot` fetches snapshot via HTTP + Bearer
7. TanStack Query caches `TraderSnapshot`
8. `useTradeSocket` connects via Socket.IO with `auth.token`
9. Backend emits `snapshot:update` → `applySocketUpdate` → `setQueryData`
10. UI re-renders without full reload

---

## Handling 401

- HTTP snapshot 401 → `AuthError` → `QueryCache.onError` clears session and redirects to login
- WebSocket auth error → `useTradeSocket.onAuthError` clears session and redirects to login

---

## Environment

Add to `.env.local`:

```env
NEXT_PUBLIC_API_URL=http://localhost:3001
```

---

## Commands

```bash
npm install
npm run dev
npm run build
npm run start
npx tsc --noEmit
```

---

## Test accounts (seed)

| Trader ID | Account ID | Broker |
|---|---|---|
| T-001 | ACC-1001 | BRK-ARWP |
| T-004 | ACC-1005 | BRK-PROP1 |
