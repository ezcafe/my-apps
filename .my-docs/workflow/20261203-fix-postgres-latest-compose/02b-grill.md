# Grill — PG 19 Upgrade Design Decisions

**Result:** frontier-empty

## Round 1 (Frontier)

❓ **Q1** - **Upgrade method for `money_pg_data`**: Should the upgrade script use **`pg_dumpall` + restore into `/var/lib/postgresql/19/docker`** (which leaves your existing `/var/lib/postgresql/18/docker` data untouched AND saves a timestamped `.sql` backup file on disk for instant rollback), rather than in-place `tianon/postgres-upgrade:18-to-19 --link`?

➡️ Yes — use `pg_dumpall` + restore (safest zero-data-loss path; keeps both the original `18/docker` directory and a `.sql` backup file).

**Answer:** Accepted recommendation ("all recommended") — use `pg_dumpall` + restore into `/var/lib/postgresql/19/docker`, keeping both original `18/docker` and timestamped `.sql` backup.

---

❓ **Q2** - **Executing the upgrade on your local `money_pg_data` volume**: During Build/Verification, should we run the upgrade script only against a **temporary test volume** (and give you the exact `pnpm db:upgrade-pg` command to run on your live `money_pg_data`), or do you want us to run it on your live `money_pg_data` volume as well?

➡️ Yes — verify on a disposable test volume first, and leave running it on your live `money_pg_data` for you to trigger (or confirm if you want us to run it).

**Answer:** Accepted recommendation ("all recommended") — verify on a disposable test volume only; leave running it on live `money_pg_data` for the user to trigger.

## Frontier Status

All design decisions are settled. Frontier is empty.
