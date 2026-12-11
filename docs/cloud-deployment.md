# Cloud deployment and validation

The production build requires the version 2 household snapshot and mutation contract. Apply the reviewed migration to staging before serving a cloud build. The migration is written for the existing audited schema. The schema fixture in the private handoff is for isolated tests only.

## Staging

1. Use a separate Supabase project or branch with the audited schema and a disposable household. Give two Auth users with confirmed email/password accounts membership in that household. Their `profiles.profile_key` values must be `pogi` and `ganda`, one of each. Provision memberships through an administrator.
2. Apply [the cloud migration](../supabase/migrations/20261212010000_cloud_sync_rewards.sql) in staging. It changes task, reward and RPC authorization, seeds the six existing default rewards when a household catalog is empty, and removes the app's tables from the Postgres Changes publication. The private household Broadcast policy replaces those row subscriptions. If an external integration uses that publication, account for the change before applying the migration.
3. Run `npm ci` with Node 24. Set `DAILYDONE_SUPABASE_URL` and `DAILYDONE_SUPABASE_PUBLISHABLE_KEY` to the staging project's public values. Use the `sb_publishable_…` key from Supabase and leave privileged keys out of the browser. Run `npm run build`, then serve `dist/` over localhost or HTTPS. A deliberate local-only build is available with `npm run build -- --preview`.
4. Open two separate browser profiles. Sign in as Pogi and Ganda. Verify create, edit, carry-forward, complete, reopen, archive and delete. Check that the sync indicator reports **Live household sync** after the private subscription joins. Compare both balances, catalog and redemption history. Give one user sufficient points and try simultaneous redemption from both profiles. Check that one redemption succeeds if the balance can afford only one.
5. Disconnect one profile, mutate from the other, and reconnect. Check that the first profile recovers through a snapshot. Refresh with each user's device PIN set, exercise a token refresh, and sign out and back in. Confirm another authenticated account without household membership cannot read or alter household data or join its private topic. On iOS Safari and Android, verify Home Screen installation, an update from an older build, dialogs, swipe actions and core mobile views.

## Production

After staging passes and the production database change is approved, back up the Supabase project and apply the same migration to production. Review the policy and RPC grants after applying it. The expected production frontend is built separately from the preview source.

After merging the branch, add repository Actions variables `DAILYDONE_SUPABASE_URL` and `DAILYDONE_SUPABASE_PUBLISHABLE_KEY` for the **production** project. Set Pages publishing to **GitHub Actions**, then manually run **Deploy DailyDone production** from `main`. Preview remains available through a separately served preview build. After deploying, check the hosted login and a two-user sync using approved test data.

Preview backups remain local. Cloud backups export the current server snapshot. Task and reward history stored on a preview device is not imported into the household, and preview points carry no cloud balance. Reopening a task removes its active earning and can reduce the balance below zero when points were already redeemed. Redemption history is kept, and the server blocks new redemptions until the available balance covers the cost.

## Automated verification

Copy the supplied schema fixture to `tests/audited-schema.sql` before running the suites. The fixture is ignored by Git.

```sh
npm ci
npx playwright install chromium
npm test
```

`CHROMIUM_PATH` can point to an installed Chromium. The browser tests run the actual frontend and Supabase JavaScript SDK in two isolated contexts against a simulated Auth and Realtime transport backed by the migrated test database. They exercise a socket outage with polling as well as a committed request with a lost response. The service-worker test includes a version update and offline reload.

The database tests apply the actual migration to the reconstructed audited schema with disposable users. They check table grants, RLS, trigger and unique-index behavior, request replay, stale edits, unauthorized and concurrent redemption, daily and streak bonuses, and reward changes after reopening. By default they use isolated PGlite. For independent PostgreSQL connections, point `DAILYDONE_TEST_DATABASE` at a fresh disposable database named `dailydone_test` on 127.0.0.1, then run `node --test tests/database.test.mjs`. The suite creates its fixture roles, schemas and data there.

## Hosted staging verification

The migration was applied to a separate Supabase project seeded with two household members and six default rewards. Two Chromium profiles used real Supabase Auth and private Realtime channels.

- Add, edit, carry-forward, delete, completion, and reopening reached the other user's browser. Disconnecting one browser proved snapshot recovery on reconnect. With its socket blocked, polling still recovered changes from Supabase.
- Simultaneous completion created one collectible and one base-point entry. Both browsers displayed three points, including the two-point daily bonus. Simultaneous redemptions produced one debit, and replaying the successful request preserved one redemption. Reload kept the history stable. Reopening removed the active earning and preserved the prior redemption.
- An authenticated non-member was denied access to household data, mutations, and the private channel. The anonymous snapshot RPC was denied. A browser session successfully refreshed its token through hosted Auth.
- Eight automated suites passed. Four database suites also passed on isolated PostgreSQL 17.12 with independent connections.

The production GitHub Pages workflow and Home Screen installation on physical iOS and Android devices remain release checks.
