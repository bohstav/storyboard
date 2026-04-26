# WAL-Based Continuous Archiving — Decision

**Date:** 2026-04-26
**Status:** Deferred
**Context:** Phase 1D Task 4 — Consider WAL-based continuous archiving for near-zero RPO

## Decision

WAL-based continuous archiving is **deferred** for the current deployment. Nightly pg_dump backups provide adequate RPO for the current single-user workload.

## Rationale

1. **Current workload is low-volume.** One user generating images — the data created between nightly backups (max 24h of generations, cost ledger entries, and project metadata) is recoverable by re-running generations. Image binaries live in MinIO, not Postgres.

2. **pg_dump provides sufficient protection.** For a database this size (<1GB projected for months), plain-format dumps complete in seconds. The 24-hour RPO window is acceptable because:
   - Generated images are stored in MinIO (backed up separately)
   - Generation metadata can be reconstructed from Kie.ai task history
   - User/project/settings data changes infrequently

3. **WAL archiving adds operational complexity.** Requires:
   - Configuring `archive_mode = on` and `archive_command` in postgresql.conf
   - Persistent WAL archive storage (additional MinIO bucket or mounted volume)
   - Point-in-time recovery (PITR) restore procedures
   - WAL segment cleanup to prevent unbounded disk growth
   - Testing restore from WAL segments regularly

4. **Cost-benefit is unfavorable now.** The complexity of WAL management outweighs the benefit of near-zero RPO for a single-user creative tool.

## When to Revisit

- Multi-user deployment (data loss affects more than one person)
- Transactional data that cannot be reconstructed (e.g., billing, payments)
- Database exceeds 10GB (pg_dump takes meaningful time)
- RPO requirement drops below 1 hour

## Implementation Notes (for future reference)

If WAL archiving is implemented later:

```ini
# postgresql.conf
wal_level = replica
archive_mode = on
archive_command = 'mc cp %p backup/storyboard-wal/%f'
archive_timeout = 300
```

Combined with the existing nightly base backup, this would enable PITR with ~5-minute RPO.
