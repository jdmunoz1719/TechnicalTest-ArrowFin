# ArrowFin Backend

REST API + real-time WebSocket backend for the multi-tenant ArrowFin trading platform.

## Stack

| Technology | Version | Role |
|---|---|---|
| NestJS | 11 | Primary framework |
| TypeScript | 5.7 | Language |
| Prisma ORM | 4.16 | Data access |
| PostgreSQL | — | Database |
| Socket.IO | 4.8 | Real-time WebSocket |
| JWT (HS256) | — | Authentication |
| Swagger / OpenAPI | 11 | API documentation |
| class-validator | 0.15 | DTO validation |
| Jest | 30 | Testing |

---

## Architecture

The backend follows **Hexagonal Architecture** (Ports & Adapters) combined with **Domain-Driven Design (DDD)** principles and is organized by feature.

```
src/
├── app.module.ts               # Root module
├── main.ts                     # Bootstrap, Swagger, CORS
│
├── auth/                       # Feature: Authentication
│   ├── core/
│   │   └── ports/
│   │       └── auth.repository.port.ts
│   ├── application/
│   │   └── auth.service.ts
│   ├── infrastructure/
│   │   ├── jwt.strategy.ts
│   │   └── prisma-auth.repository.ts
│   ├── presentation/
│   │   ├── auth.controller.ts
│   │   └── dtos/
│   └── auth.module.ts
│
├── snapshot/                   # Feature: Daily Snapshot
│   ├── core/
│   │   ├── domain/
│   │   │   └── snapshot.entity.ts
│   │   └── ports/
│   │       └── snapshot.repository.port.ts
│   ├── application/
│   │   └── snapshot.service.ts
│   ├── infrastructure/
│   │   └── prisma-snapshot.repository.ts
│   ├── presentation/
│   │   ├── snapshot.controller.ts
│   │   └── dtos/
│   └── snapshot.module.ts
│
├── gateway/                    # Feature: WebSocket
│   ├── presentation/
│   │   ├── trading.gateway.ts
│   │   └── dtos/
│   └── gateway.module.ts
│
├── dev-tools/                  # Feature: Development tools
│   ├── application/
│   │   └── dev-tools.service.ts
│   ├── presentation/
│   │   ├── dev-tools.controller.ts
│   │   └── dtos/
│   └── dev-tools.module.ts
│
├── shared/                     # Shared infrastructure
│   └── prisma/
│       ├── prisma.module.ts
│       └── prisma.service.ts
│
└── common/                     # Cross-cutting concerns
    ├── decorators/
    │   └── current-trader.decorator.ts
    ├── filters/
    │   └── global-exception.filter.ts
    ├── guards/
    │   └── jwt-auth.guard.ts
    └── validators/
        └── is-trading-date.validator.ts
```

---

## Why this structure

### Feature separation
Each module (`auth`, `snapshot`, `gateway`, `dev-tools`) is self-contained: it has its own domain, ports, infrastructure, and presentation layers. Removing a feature means deleting a folder without side effects.

### Layers inside each feature

| Layer | Folder | Responsibility |
|---|---|---|
| **Domain** | `core/domain/` | Business entities, value objects, pure logic. No external dependencies. |
| **Ports** | `core/ports/` | Abstract interfaces (contracts) that the application needs from the outside world. |
| **Application** | `application/` | Use cases: orchestrates domain logic and ports. |
| **Infrastructure** | `infrastructure/` | Concrete port implementations (Prisma, JWT). |
| **Presentation** | `presentation/` | HTTP controllers, DTOs, WebSocket gateway. |

The dependency rule is one-way: `presentation → application → domain/ports`. Infrastructure implements ports but does not depend on application.

---

## SOLID principles

### Single Responsibility Principle (SRP)
- `SnapshotService` only computes snapshots; it does not access the database directly.
- `PrismaSnapshotRepository` only executes queries; it does not contain business logic.
- `JwtAuthGuard` only verifies that a user is authenticated.
- `JwtStrategy` only validates the token and re-checks the DB.
- `GlobalExceptionFilter` only formats error responses.

### Open/Closed Principle (OCP)
- Repositories are abstractions (`SnapshotRepository`, `AuthRepository`). You can replace Prisma with another ORM by injecting a new implementation without changing application logic.

### Liskov Substitution Principle (LSP)
- Any `SnapshotRepository` implementation (for example, `InMemorySnapshotRepository` for tests) can substitute `PrismaSnapshotRepository` without breaking `SnapshotService`.

### Interface Segregation Principle (ISP)
- `AuthRepository` exposes only two methods specifically for authentication. It does not expose generic CRUD operations.
- `SnapshotRepository` exposes only the methods needed for snapshot calculation.

### Dependency Inversion Principle (DIP)
- `SnapshotService` depends on `SnapshotRepository` (abstraction), not on `PrismaSnapshotRepository` (concrete).
- NestJS injects the concrete implementation into the module without the service knowing about it.

---

## Multi-tenant security

### Broker isolation
- `brokerId` is the tenant key. Each JWT contains `{ sub: traderId, bid: brokerId, aid: accountId }`.
- All queries include `brokerId` in the `WHERE` clause — a trader can never access another broker's data.
- Tenant validation is done in a single query to prevent TOCTOU race conditions.

### IDOR prevention
- `GET /snapshot/:accountId` returns **403** (never 404) when the account is not accessible.
- The path `accountId` must match the `aid` value in the JWT.

### WebSocket auth
- The token is sent in `socket.handshake.auth.token`, never in query parameters.
- Verification occurs on connect: failure emits `error` and disconnects before any data is accepted.
- Room isolation uses `broker:{brokerId}:account:{accountId}`. A fill for `ACC-1001` never reaches `ACC-1002`.

### PII-safe logging
- Only `traderId`, `brokerId`, and `accountId` are logged. Names, emails, balances, and KYC data are never logged.
- 5xx errors always return `"Internal server error"` with no internal details.

---

## File overview

### `src/main.ts`
Bootstraps the NestJS application. Responsibilities:
- Configures Swagger UI at `/api` with bearer scheme `'access-token'`
- Enables CORS (origin configurable via `FRONTEND_URL`)
- Starts the server on `PORT` (default: 3001)

### `src/app.module.ts`
Root module. Imports all feature modules and registers global providers:
- `ValidationPipe` with `whitelist: true, transform: true` — strips undeclared DTO fields and transforms types automatically
- `GlobalExceptionFilter` — catches all exceptions and formats them into a uniform JSON response

---

### Feature: AUTH

#### `src/auth/core/ports/auth.repository.port.ts`
Contract that defines what the application layer needs to authenticate. It also exports the `AccountWithBroker` type.

#### `src/auth/application/auth.service.ts`
Login use case. It verifies the account in the DB and then generates a JWT HS256 token with payload `{ sub: traderId, bid: brokerId, aid: accountId, exp: +15min }`.

#### `src/auth/infrastructure/prisma-auth.repository.ts`
Concrete implementation of `AuthRepository` using Prisma. It includes `brokerId` in the `WHERE` clause to enforce tenant isolation.

#### `src/auth/infrastructure/jwt.strategy.ts`
Passport-JWT strategy. For each protected request:
1. Extracts the Bearer token from `Authorization`
2. Verifies HS256 signature with `JWT_SECRET` and forces `['HS256']` algorithm
3. Re-validates the token payload against the DB to capture revoked tokens
4. Returns `{ traderId, brokerId, accountId }` as `req.user`

#### `src/auth/presentation/auth.controller.ts`
`POST /auth/login`. Public endpoint. Receives `LoginRequestDto` and returns `LoginResponseDto`.

#### `src/auth/presentation/dtos/login-request.dto.ts`
Login input: `traderId` and `accountId`. Validation uses `@IsNotEmpty`, `@IsString`, and `@MaxLength(50)`.

#### `src/auth/presentation/dtos/login-response.dto.ts`
Response payload: `{ accessToken: string }`.

#### `src/auth/auth.module.ts`
Registers `PassportModule`, `JwtModule` (HS256, 15 minutes), `AuthService`, `JwtStrategy`, and the `AuthRepository` implementation. Exports `JwtModule` so `GatewayModule` can verify WebSocket tokens.

---

### Feature: SNAPSHOT

#### `src/snapshot/core/domain/snapshot.entity.ts`
Aggregate root `TraderSnapshot`. Its constructor computes `riskScore` automatically:
```
riskScore = min(100, Σ|position_notional| / account_balance × 100)
```
It defines value object interfaces for `Position`, `DailyPnl`, and raw `FillRecord` input.

#### `src/snapshot/core/ports/snapshot.repository.port.ts`
Repository contract with two operations:
- `findAccountWithTenantCheck(accountId, traderId, brokerId)` — verifies the account/trader/broker triple atomically
- `findDayFills({ accountId, brokerId, tradeDate })` — returns all fills for the day with instrument data

#### `src/snapshot/application/snapshot.service.ts`
Main use case. Flow:
1. `findAccountWithTenantCheck` → 403 if inaccessible (IDOR prevention)
2. `findDayFills` → fetches the day’s fills
3. `computeFromFills(fills)` → computes open positions and P&L using FIFO matching
4. Returns `TraderSnapshot`

`computeFromFills` is a pure function exported for unit testing. The FIFO algorithm uses `longQueue` and `shortQueue` per instrument and closes opposite positions in first-in, first-out order.

#### `src/snapshot/infrastructure/prisma-snapshot.repository.ts`
Implementation of the snapshot repository. The fill query includes a join on `instrument` to obtain `pointValueUsd` for notional and P&L calculations.

#### `src/snapshot/presentation/snapshot.controller.ts`
`GET /snapshot/:accountId`. Uses `JwtAuthGuard` and `@CurrentTrader()`.
- Verifies that the route `accountId` matches `aid` from the JWT → 403 if mismatched
- Accepts `?date=YYYY-MM-DD` to query previous days

#### `src/snapshot/presentation/dtos/get-snapshot-query.dto.ts`
Optional `date` query parameter validated with `@IsTradingDate()` to prevent future dates.

#### `src/snapshot/presentation/dtos/snapshot-response.dto.ts`
Response DTO with `static from(snapshot: TraderSnapshot)`. It omits `brokerId` so tenant keys are never exposed to clients.

#### `src/snapshot/presentation/dtos/position.dto.ts`
Nested DTO for `Position` with `@ApiProperty` decorators.

#### `src/snapshot/presentation/dtos/pnl.dto.ts`
Nested DTO for `DailyPnl` with `@ApiProperty` decorators.

#### `src/snapshot/snapshot.module.ts`
Provides `SnapshotService` and the `SnapshotRepository` implementation. Exports them so `DevToolsModule` can recompute snapshots after simulating fills.

---

### Feature: GATEWAY (WebSocket)

#### `src/gateway/presentation/trading.gateway.ts`
WebSocket gateway under namespace `/trading`. Implements `OnGatewayConnection` and `OnGatewayDisconnect`.

`handleConnection(client)`:
1. Reads `client.handshake.auth.token`
2. Validates it with `jwtService.verify` using HS256
3. Extracts `{ sub, bid, aid }` from the payload
4. Joins the client to room `broker:{brokerId}:account:{accountId}`
5. Emits `connected { accountId }` to the client
6. On any failure, emits `error` and disconnects immediately

`publishFillUpdate(snapshot, fill)` emits `snapshot:update` only to the account’s room. It is called by `DevToolsService`.

`handleRefresh` listens for `snapshot:refresh` from the client and responds with `snapshot:refreshing`.

`snapshot:update` payload format:
```json
{
  "fill": { "id", "instrumentSymbol", "side", "quantity", "price" },
  "snapshot": { "positions", "pnl", "riskScore", "accountBalance" }
}
```

#### `src/gateway/presentation/dtos/fill-event.dto.ts`
Defines the fill shape inside the WebSocket event.

#### `src/gateway/presentation/dtos/snapshot-update-event.dto.ts`
Defines the complete payload for `snapshot:update`.

#### `src/gateway/presentation/dtos/connected-event.dto.ts`
Defines the `connected` event payload with `accountId`.

#### `src/gateway/gateway.module.ts`
Imports `AuthModule` so the gateway can use `JwtService`.

---

### Feature: DEV-TOOLS

#### `src/dev-tools/application/dev-tools.service.ts`
Service to simulate fills for development only. Flow:
1. Verifies the account belongs to the broker in the JWT (tenant check)
2. Verifies the instrument exists in the database
3. Persists the fill through Prisma
4. Recomputes the snapshot via `SnapshotService.getDailySnapshot`
5. Publishes `snapshot:update` through WebSocket using `TradingGateway.publishFillUpdate`

This flow demonstrates the full chain: HTTP → DB → recompute → WebSocket.

#### `src/dev-tools/presentation/dev-tools.controller.ts`
`POST /dev-tools/fills`. Guards the endpoint with `JwtAuthGuard` and uses `@CurrentTrader()`.
Accepts `SimulateFillRequestDto` and returns `SimulateFillResponseDto`.

#### `src/dev-tools/presentation/dtos/simulate-fill-request.dto.ts`
Strict validations:
- `quantity`: `@IsInt @Min(1) @Max(10000)`
- `price`: `@IsNumber({ maxDecimalPlaces: 4 }) @Min(0.0001) @Max(999999.9999)`
- `side`: `@IsEnum(['BUY', 'SELL'])`
- `instrumentSymbol`: `@IsString @MaxLength(20)`

#### `src/dev-tools/presentation/dtos/simulate-fill-response.dto.ts`
Response includes `fillId`, the executed fill details, ISO `filledAt`, and a confirmation message.

#### `src/dev-tools/dev-tools.module.ts`
Imports `PrismaModule`, `SnapshotModule`, and `GatewayModule` so `DevToolsService` can access all required services.

---

### SHARED

#### `src/shared/prisma/prisma.service.ts`
Extends `PrismaClient`. Connects on `onModuleInit` and disconnects on `onModuleDestroy`.

#### `src/shared/prisma/prisma.module.ts`
Global module. Exports `PrismaService` so it is available without explicit import in every module.

---

### COMMON

#### `src/common/guards/jwt-auth.guard.ts`
Extends Passport’s `AuthGuard('jwt')`. Its `handleRequest` method throws `UnauthorizedException('Authentication required')` if no user is present — a generic message that never leaks JWT details.

#### `src/common/decorators/current-trader.decorator.ts`
Parameter decorator `@CurrentTrader()` that extracts `req.user` from `JwtStrategy` and exposes it as `AuthenticatedTrader { traderId, brokerId, accountId }` in controller methods.

#### `src/common/filters/global-exception.filter.ts`
Global `@Catch()` filter that formats all exceptions into a uniform JSON response:
```json
{ "statusCode": 4xx/5xx, "message": "...", "timestamp": "..." }
```
For 5xx errors, it always returns `"Internal server error"`.
It also detects `class-validator` errors and groups them by field: `{ "errors": { "price": ["must be positive"] } }`.

#### `src/common/validators/is-trading-date.validator.ts`
Custom validator that checks:
1. `YYYY-MM-DD` format is valid
2. The date is not in the future

Used in `GetSnapshotQueryDto` with `@IsTradingDate()`.

---

## Database

### Models and relationships

```
Broker (1) ──→ (*) Trader (1) ──→ (*) Account (1) ──→ (*) Fill
                                                              ↓
                                                        Instrument
```

- **Broker**: Multi-tenant entity with `apiKeyHash` for integration authentication.
- **Trader**: End user. Contains regulated KYC/PII fields.
- **Account**: Trading account with `balance`, `buyingPower`, and `maxPositionSize`.
- **Fill**: Order execution. Immutable once created.
- **Instrument**: Financial asset with margin and tick data.

### Database indexes

| Table | Index | Purpose |
|---|---|---|
| `traders` | `(broker_id, id)` | Tenant verification during authentication and token validation |
| `accounts` | `(trader_id)` | Listing trader accounts |
| `fills` | `(account_id, filled_at)` | Critical path: daily fills query by account |
| `fills` | `(instrument_symbol, filled_at)` | Instrument-level analysis |

---

## API Reference

| Method | Path | Auth | Description |
|---|---|---|---|
| `POST` | `/auth/login` | No | Get JWT using traderId and accountId |
| `GET` | `/snapshot/:accountId` | Bearer | Trader daily snapshot |
| `POST` | `/dev-tools/fills` | Bearer | Simulate a fill and trigger WS event |
| WS | `/trading` | JWT in `handshake.auth.token` | Real-time fill stream |

### Swagger UI

```
http://localhost:3001/api
```

Click `Authorize` and paste the JWT obtained from `/auth/login`.

---

## Environment variables

```env
DATABASE_URL=postgresql://user:pass@localhost:5432/arrowfin
JWT_SECRET=<minimum 32 characters>
PORT=3001
FRONTEND_URL=http://localhost:3000
```

---

## Tests

```bash
npx jest                                  # Run all tests
npx jest test/snapshot.service.spec.ts    # FIFO P&L, tenant isolation, risk score
npx jest test/snapshot.controller.spec.ts # IDOR prevention, PII, 403/500
npx jest test/trading.gateway.spec.ts     # WebSocket integration
```

### Coverage

| Suite | Tests | What it validates |
|---|---|---|
| `snapshot.service.spec.ts` | 12 | FIFO P&L matching, tenant isolation, riskScore formula |
| `snapshot.controller.spec.ts` | 12 | IDOR prevention, PII exclusion, 403/500 |
| `trading.gateway.spec.ts` | 6 | WS connection, auth, tenant isolation, snapshot:update, refresh |

---

## Commands

```bash
npm run start:dev    # Development with hot reload
npm run build        # Compile TypeScript → dist/
npm run start:prod   # Run production from dist/
npm run test         # Unit and integration tests
npx prisma generate  # Regenerate Prisma Client after schema changes
npx prisma migrate dev --name <name>  # Create and apply a migration
npm run seed         # Seed sample data
```
