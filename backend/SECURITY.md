# SECURITY.md

## 1. Auth Model

### REST endpoint authentication

Every protected route uses `JwtAuthGuard`, which delegates to Passport's `JwtStrategy`. The strategy:

1. Extracts the Bearer token from the `Authorization` header only (not cookies, not query params — query params appear in server logs and referrer headers).
2. Verifies the signature with `HS256` and the server-side secret. The algorithm is **explicitly specified** in the `verify` call — this prevents the ["none" algorithm attack](https://auth0.com/blog/critical-vulnerabilities-in-json-web-token-libraries/) where a malicious client strips the signature.
3. After signature verification, **re-queries the database** to confirm the (traderId, accountId, brokerId) triple still exists and is consistent. This catches revoked sessions even if the token hasn't expired.

The JWT payload contains only opaque identifiers: `{ sub: traderId, bid: brokerId, aid: accountId }`. No PII, no balance, no email.

Access tokens expire in 15 minutes (`JWT_EXPIRY` env). This assessment does not implement refresh tokens — see Section 5.

### WebSocket authentication

The WebSocket authenticates **at handshake time**, not at message time. The token is passed in `socket.handshake.auth.token` (not as a query parameter — WS query params are logged by most infrastructure).

In `TradingGateway.handleConnection`:
- Token is verified with the same `HS256` + explicit algorithm enforcement as the REST path.
- Any failure (missing token, invalid signature, expired token) triggers `client.disconnect(true)` **before** the client joins any room. The client receives `{ message: "Authentication failed" }` with no additional detail.
- On success, the client is placed into a Socket.IO room named `broker:<brokerId>:account:<accountId>`.

**What stops cross-tenant subscription:** Room membership. `server.to(room).emit(...)` delivers events only to clients in that room. A client authenticated as `T-003 / BRK-PROP1` is in room `broker:BRK-PROP1:account:ACC-1004`. A fill event for `ACC-1001 / BRK-ARWP` is emitted to `broker:BRK-ARWP:account:ACC-1001`. These rooms are disjoint. There is no `server.emit(...)` call anywhere in the codebase.

---

## 2. Tenant Isolation

### Where it's enforced

Tenant isolation is enforced in **two layers**:

**Layer 1 — Controller (path parameter check):**
```typescript
// SnapshotController.getSnapshot
if (accountId !== trader.accountId) {
  throw new ForbiddenException('Account not accessible');
}
```
The accountId in the URL path must match the accountId embedded in the JWT. This prevents a trader from requesting a different account's snapshot by changing the URL — even if they have a valid token.

**Layer 2 — Repository (compound query):**
```typescript
// PrismaSnapshotRepository.findAccountWithTenantCheck
return this.prisma.account.findFirst({
  where: {
    id: accountId,
    traderId,                    // must match JWT.sub
    trader: { brokerId },        // must match JWT.bid
  },
  ...
});
```
All three conditions are evaluated in a single SQL query with `AND` semantics. This is intentional: fetching the account first and checking `brokerId` in application code creates a time-of-check/time-of-use window. A single compound query has no such window.

The same pattern repeats in `findDayFills` — the `account.trader.brokerId` join is included as defense-in-depth, even though the account has already been verified by the time fills are queried.

**If someone forgets a `WHERE brokerId = ?` six months from now:**

The Controller check (Layer 1) would still catch cross-account requests within the same broker, because accountId is JWT-bound. Cross-broker access would require a forged JWT with a different `bid` claim — impossible without the server secret.

The second-day improvement mentioned in the README — a Prisma middleware that automatically injects `brokerId` from AsyncLocalStorage — would make this structural rather than relying on every new developer remembering Layer 2.

### The T-001 / T-010 case (same person, two brokers)

The dataset includes two trader records with the same email and personal details: `T-001` on `BRK-ARWP` and `T-010` on `BRK-PROP1`. Both are intentionally kept isolated. The JWT for `T-001/BRK-ARWP` cannot access any account under `BRK-PROP1`, because the `brokerId` in the JWT is verified against the database in every query. The shared email is irrelevant to isolation — tenant scope is `broker_id`, not email.

---

## 3. PII Handling

### What I considered PII in this dataset

**Direct PII (clearly regulated under CFTC/NFA):**
- `first_name`, `last_name` — identity
- `email` — contact identifier
- `phone` — contact identifier
- `dob` — date of birth
- `ssn_last4` — partial SSN (still PII)
- `address_line1`, `city`, `state`, `postal_code` — physical address
- `account_number` (e.g. `APX-100001`) — financial account identifier
- `account.balance`, `account.buying_power` — financial data

**Embedded PII in unstructured fields (requires careful handling):**
- `traders.notes` — T-002's notes field contains Sarah Chen's phone number and an alternate email (`sarah.chen.alt@gmail.com`). This is a cross-trader PII leak in the source data.
- `traders.audit_notes` — T-005's audit_notes contains a plaintext temporary password (`Temp!2024`). T-004's contains a specific withdrawal amount.
- `brokers.api_key_hash` — not PII but a secret; treated equivalently.

**Non-obvious PII:**
- `tax_id_hash` — already hashed in source, but the hash itself is a unique identifier linked to a person. Stored but never returned in API responses.
- `ssn_last4` — "last 4 only" doesn't exempt it from CFTC/NFA PII classification.

### What's logged vs. redacted

**Logged (safe identifiers only):**
- `traderId` (e.g. `T-001`)
- `brokerId` (e.g. `BRK-ARWP`)
- `accountId` (e.g. `ACC-1001`)
- HTTP method and path
- Error message (sanitized, never raw exception with stack trace)

**Never logged:**
- Name, email, phone, address, DOB, SSN
- Account number, balance
- The contents of `notes` or `audit_notes` — these fields contain embedded PII
- Request body (could contain PII from client)
- JWT payload (contains accountId; logged separately as structured field)

This is enforced in `GlobalExceptionFilter`, which explicitly calls out the excluded fields in a comment, and in `JwtStrategy.validate`, which logs only the trader/broker IDs.

### DB storage vs. WebSocket transmission

**In the database:** All PII fields are stored. The seed script writes them as-is per the assessment instructions. In production, `ssn_last4`, `dob`, `address_line1`, and `account_number` would be encrypted at rest using KMS-managed column encryption (see Section 5). The `notes` and `audit_notes` fields with embedded raw PII would be rejected or sanitized at ingestion.

**Over WebSocket:** The `snapshot:update` event payload contains **only computed values**: positions (instrument symbol, qty, price), P&L figures, and risk score. It does not transmit the trader's name, email, account number, or balance. The `accountBalance` is included in the snapshot because it's required for the risk score display — in production this would be masked to a rounded figure or omitted, with the risk score communicated as a categorical level (LOW / MEDIUM / HIGH) instead.

---

## 4. One Vulnerability I Didn't Introduce

**IDOR (Insecure Direct Object Reference) via account ID enumeration**

The naive implementation of `GET /snapshot/:accountId` would be:
```typescript
// ❌ Vulnerable: fetches by ID alone, returns 404 if not found
const account = await prisma.account.findUnique({ where: { id: accountId } });
if (!account) throw new NotFoundException();
```

This leaks whether account IDs exist. A trader could iterate `ACC-1001`, `ACC-1002`, etc., get 200s for existing accounts and 404s for non-existing ones, and map out the account space — even if they can't read the data.

The implementation uses `ForbiddenException` in all cases where an account is not accessible, regardless of whether the account exists:

```typescript
// ✅ In SnapshotController:
if (accountId !== trader.accountId) {
  throw new ForbiddenException('Account not accessible');  // not 404
}

// ✅ In SnapshotService:
const account = await this.repo.findAccountWithTenantCheck(accountId, traderId, brokerId);
if (!account) {
  throw new ForbiddenException('Account not accessible');  // not NotFoundException
}
```

Both the "wrong accountId in URL" case and the "account doesn't exist in this tenant" case return 403. An attacker can't distinguish between "this account ID doesn't exist" and "this account exists but isn't yours." The account ID space is not enumerable via the snapshot endpoint.

---

## 5. What I'd Do in Production But Didn't

**Rate limiting:** Implement per-trader rate limiting on `GET /snapshot/:accountId` using `@nestjs/throttler` with a Redis store, keyed on `(brokerId, traderId)` — not by IP, which is unreliable behind a load balancer. Also rate-limit `POST /dev/fills` (or remove it entirely and replace with a proper market data integration). The WebSocket connection itself should be limited to one connection per `(traderId, accountId)` pair — the current implementation allows multiple simultaneous connections to the same account room.

**Audit logging:** Every access to PII-adjacent data (snapshot reads, fill creation) should write to an append-only audit log with: timestamp, traderId, brokerId, accountId, action, and a request correlation ID. No PII in the audit log — just enough to reconstruct who accessed what and when. This is a CFTC/NFA record-keeping requirement for regulated entities.

**KMS-encrypted columns:** Fields `ssn_last4`, `dob`, `address_line1`, `account_number`, and `balance` should be encrypted at rest using envelope encryption (AWS KMS or equivalent). Prisma doesn't natively support column-level encryption, so this would be implemented as a Prisma client extension that encrypts before write and decrypts after read, using a data key that's itself encrypted by a KMS CMK.

**PII redaction in the `notes`/`audit_notes` fields:** The source data contains embedded PII in unstructured text (phone numbers, email addresses, plaintext passwords). In production, these fields would either be rejected at ingestion with a structured alternative, or run through a PII detection/redaction pipeline (AWS Comprehend or equivalent) before storage. The plaintext password in T-005's `audit_notes` would trigger an immediate security incident response.

**Structured log redaction:** Use a logging library (Pino or Winston) with a redaction plugin configured to mask known PII field names (`email`, `phone`, `ssn*`, `address*`, `dob`) anywhere they appear in log output — including in unexpected places like error messages that might accidentally include request context.
