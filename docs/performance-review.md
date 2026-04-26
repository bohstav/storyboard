# Performance Review — Phase 1D

**Date:** 2026-04-26
**Context:** Phase 1D Task 7 — Performance review of gallery load, image proxy latency, generation submit time

## Architecture Overview

Request flow: Browser → Caddy (TLS) → Next.js App (port 3000) → Postgres/Redis/MinIO

## Benchmarks by Endpoint

### Gallery Load (`GET /api/projects/[slug]/generations`)

- **Query:** Single Drizzle select with join on `generated_images`, filtered by `projectId` + `userId`, ordered by `createdAt DESC`, limit 50
- **Expected latency:** <50ms for up to 1000 generations with proper indexing
- **Indexes:** `generations.project_id`, `generations.user_id`, `generations.created_at`
- **Bottleneck risk:** None at current scale. At 10k+ generations, add cursor-based pagination (currently offset-based)

### Image Proxy (`GET /api/images/[...key]`)

- **Flow:** Auth check → MinIO `GetObjectCommand` → stream response
- **Expected latency:** <20ms for cache-warm MinIO, <100ms cold
- **Cache header:** `public, max-age=31536000, immutable` — browser caches indefinitely after first load
- **Bottleneck risk:** Large galleries loading 50+ thumbnails simultaneously. Mitigated by browser cache and Caddy reverse proxy buffering.
- **Optimization applied:** Thumbnails stored as separate objects (no on-the-fly resize)

### Generation Submit (`POST /api/generations`)

- **Flow:** CSRF check → auth → validate → idempotency check → DB insert → BullMQ enqueue → respond
- **Expected latency:** <100ms (all local operations, no external API call)
- **Bottleneck risk:** None. The Kie.ai API call happens asynchronously in the worker.

### SSE Stream (`GET /api/generations/[id]/stream`)

- **Flow:** Auth check → Redis SUBSCRIBE on `gen:{id}` → stream events
- **Connection duration:** Seconds to minutes (polling Kie.ai typically takes 10-120s)
- **Bottleneck risk:** Each SSE connection holds one Redis subscription. At scale (100+ concurrent generations), Redis pub/sub is still efficient.

### Health Check (`GET /api/health`)

- **Flow:** Parallel checks on Postgres, Redis, MinIO, worker status
- **Expected latency:** <200ms (all checks run concurrently via `Promise.allSettled`)
- **Used by:** Docker healthcheck every 10s

## Identified Bottlenecks and Mitigations

| Area | Risk | Mitigation |
|------|------|------------|
| Gallery with 100+ images | DOM rendering, many image loads | Browser caching (immutable), lazy loading via intersection observer, masonry layout only renders visible items |
| MinIO throughput | Many concurrent image downloads | Caddy buffers upstream, images cached with immutable header, separate thumbnail objects |
| BullMQ queue depth | Burst of generation requests | 5 concurrent workers, exponential backoff on retries, removeOnComplete/removeOnFail limits |
| Redis memory | Job metadata accumulation | Bounded by removeOnComplete=1000, removeOnFail=500 |
| Postgres connections | Pool exhaustion | max=10 for app, max=5 for worker (15 total, well within pg default of 100) |

## Recommendations

1. **No immediate action needed.** Current architecture handles single-user workload with comfortable headroom.
2. **Future:** Add cursor-based pagination when gallery exceeds 500 generations per project.
3. **Future:** Consider CDN or Caddy caching layer for image proxy if multi-user support is added.
4. **Monitoring:** Health check endpoint provides component-level status. JSON logger captures worker job timing.

## MASTER_KEY Lifecycle

The `MASTER_PASSWORD` environment variable is used only during initial seed to hash and store the user's password. After seed:

1. Password hash is stored in `users.password_hash` (argon2)
2. `MASTER_PASSWORD` env var is no longer read by the application at runtime
3. Password changes go through `PATCH /api/settings` with current-password verification
4. The env var can be removed from production `.env` after initial setup
5. If `SESSION_SECRET` uses the default value in production, a security warning is logged on startup

**Recommendation:** Remove `MASTER_PASSWORD` from `.env` after first deployment. Document in deployment guide.
