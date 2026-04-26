# Security Review — Phase 1D

**Date:** 2026-04-26
**Context:** Phase 1D Task 8 — OWASP top-10 review, input validation, rate limiting, env var hardening

## OWASP Top 10 Assessment

### 1. Broken Access Control — MITIGATED
- All API routes check `session.isLoggedIn && session.userId`
- Project/generation queries filter by `userId` to prevent cross-user access
- Session uses `httpOnly`, `sameSite: lax`, `secure` (in production)

### 2. Cryptographic Failures — MITIGATED
- Passwords hashed with argon2 (memory-hard, resistant to GPU attacks)
- Session encrypted with iron-session (AES-256-GCM)
- `SESSION_SECRET` production warning on default value
- CSRF tokens: 32 bytes of crypto.randomBytes

### 3. Injection — MITIGATED
- SQL: Drizzle ORM parameterizes all queries (no raw SQL except `SELECT 1` in healthcheck)
- XSS: React auto-escapes JSX output. No `dangerouslySetInnerHTML` usage
- Command injection: No shell exec in application code

### 4. Insecure Design — LOW RISK
- Single-user application reduces attack surface
- Defense-in-depth: proxy-level CSRF + route-level CSRF + cookie SameSite

### 5. Security Misconfiguration — MITIGATED
- Production session secret enforcement (warning log)
- MinIO credentials configurable via env vars (not hardcoded for prod)
- Caddy handles TLS automatically
- Health endpoint unauthenticated by design (standard practice for orchestrators)

### 6. Vulnerable Components — ACCEPTABLE
- Dependencies: Next.js 16, argon2, iron-session, drizzle-orm, bullmq, ioredis
- All are actively maintained packages. Run `npm audit` before each deployment.

### 7. Authentication Failures — MITIGATED
- Rate limiting: 5 login attempts per minute per IP
- Password max length: 256 chars (prevents argon2 DoS)
- No username enumeration (single-user, fixed error messages)

### 8. Data Integrity Failures — MITIGATED
- Idempotency keys prevent duplicate generation submissions
- CSRF double-submit cookie pattern prevents forged requests
- Webhook endpoint (`/api/webhooks/kie`) is unauthenticated but idempotent — skips terminal generations

### 9. Logging & Monitoring — IMPLEMENTED
- Structured JSON logger with component, timestamp, error context
- Worker job lifecycle logged (start, complete, fail)
- Health check provides service-level monitoring

### 10. Server-Side Request Forgery (SSRF) — LOW RISK
- Image downloads in worker fetch from Kie.ai URLs only (returned by their API)
- No user-controlled URL fetching in the application
- MinIO connections use configured endpoint only

## Input Validation Summary

| Endpoint | Validation |
|----------|-----------|
| POST /api/auth/login | Password required, string type, max 256 chars, rate limited |
| POST /api/generations | projectId/prompt/modelId required, string types, prompt max 10k, model/ratio/quality validated against registry |
| POST /api/projects | Name required, string type, max 200 chars |
| POST /api/assets | Kind required, name required, string types |
| PATCH /api/settings | Current password required for password change, field type validation |
| POST /api/webhooks/kie | taskId required, status validated |

## Rate Limiting

| Endpoint | Limit | Window |
|----------|-------|--------|
| POST /api/auth/login | 5 requests | 60 seconds per IP |

**Note:** Generation endpoint relies on idempotency dedup (60s window) rather than rate limiting, since legitimate use may involve rapid submissions.

## Env Var Hardening

| Variable | Status |
|----------|--------|
| SESSION_SECRET | Production warning if default. Must be 32+ chars. |
| MASTER_PASSWORD | Used only at seed time. Remove after initial deployment. |
| DATABASE_URL | Set via docker-compose environment. Not exposed to client. |
| KIE_API_KEY | Stored per-user in DB. Masked in settings API response. |
| MINIO_ACCESS_KEY/SECRET_KEY | Configurable. Default values for dev only. |

## Remaining Recommendations

1. Add `npm audit` to CI pipeline
2. Consider adding rate limiting to generation endpoint if multi-user
3. Add Content-Security-Policy headers via Caddy when deploying to production
4. Rotate SESSION_SECRET periodically (invalidates all sessions)
