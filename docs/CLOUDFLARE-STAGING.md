# Freedom Bits: independent Cloudflare D1 staging

This is a separate, owner-only test deployment. The original ChatGPT Site and its R2 records remain intact. Do not deploy to the existing production Worker `freedombits` or to the managed Site as part of this setup.

## Architecture

The staging entrypoint (`src/hosting/cloudflare.mjs`) validates the platform-provided Access context, exact expected audience, owner email, host and same-origin POST requests. Incoming managed-Site identity headers are ignored and a server-selected owner namespace is supplied instead. Missing Access configuration fails closed. The existing managed Site entrypoint remains unchanged.

The D1 adapter implements the existing JSON-document storage interface, including metadata, ETags, conditional writes, key-prefix pagination and bulk reads. One SQL table preserves the original report formats and revision keys. No domain weights or selection rules are changed. Native normalized tables can be introduced later if needed, rather than rewriting the report schema during hosting migration. Conditional single-row writes are atomic. Existing multi-alias operations still use sequential writes and are not cross-object transactions; a full reconciliation is required after interrupted multi-record writes.

D1 Free enforces its account storage/read/write limits. The expected database maximum on Workers Free is 500 MB. Monitor actual storage and row usage in D1 Metrics. Stay on Workers Free; do not activate R2 or upgrade to paid services. The local adapter also rejects records above 1.8 MB (D1 row-size safety margin).

## Dashboard prerequisites (owner does these)

1. Confirm the existing D1 database `freedombits-staging` (its ID is recorded in `wrangler.staging.jsonc`). IDs are identifiers, not credentials.
2. Create a second Worker named `freedombits-staging` using the Hello World placeholder. Do not replace the `freedombits` production placeholder.
3. Enable Cloudflare Zero Trust / Access on its free plan if necessary. Under Workers & Pages → Access (or the staging Worker's Access tab), protect both the staging deployment URL and any preview URL. Only allow the owner's verified email address. Do not use a bypass or public policy.
4. Find the Access application Audience (AUD) tag in Zero Trust → Access controls → Applications → edit application → Additional settings. In the staging Worker's Settings → Variables and Secrets, set `ACCESS_AUD` and `OWNER_EMAIL` (owner's allowed email). These must be set in the dashboard; no values in Git. The configured staging URL is `https://freedombits-staging.dhanvantari.workers.dev`. Missing or mismatched values deny access.
5. The D1 schema migration is `migrations/0001_object_store.sql`. Apply it only to the staging DB using the D1 console (copy approved SQL file) or Wrangler. No live R2 objects are imported by this schema-only migration.

## Connect GitHub only after the change is reviewed and approved

Use Workers & Pages → freedombits-staging → Settings → Builds → Connect. Install Cloudflare's Git integration only for the private `coderRashmi/holygrail` repository. Set the branch only to the approved staging/integration branch; disable other preview builds. Set build command to `npm run build:staging`. Deploy command: `npx wrangler deploy --config wrangler.staging.jsonc`. Match the Worker name in the configuration. Verify the branch includes this configuration before allowing an initial build/deploy.

Alternately use an owner-authorized Wrangler environment for explicit staging deployment:

```sh
npm test
npm run build:staging
node --check worker/index.js
npx wrangler d1 migrations apply freedombits-staging --remote --config wrangler.staging.jsonc
npx wrangler deploy --config wrangler.staging.jsonc
```

Only execute the last two commands after confirming the exact staging database, Worker and Access configuration. Never paste an API token into chat or Git. The normal managed Site build `npm run build` is separate and does not use this configuration. Do not set automatic production deployment from main yet.

## Staging verification gates

- Direct anonymous traffic and forged managed Site identity headers cannot access reports or write data.
- Sign in with the allowed owner email, verify stage panels and synthetic report writes; check SQL row counts and conditional update behavior.
- Load and rank a full synthetic 53-company data set and inspect D1/Worker free-plan resource metrics.
- Confirm links target staging, not the original Site.
- External MCP access still needs its own properly authorized integration; the staging Worker does not implement ChatGPT connector OAuth or accept external API credentials. Browser POSTs are same-origin only.
- Export private R2 data through a separately authorized, owner-authenticated export mechanism. Verify counts, checksums, all report aliases, historical records, preferences, technical readings, selection lock, and the old-to-new owner namespace mapping. The original R2 storage remains primary until validated. Import to staging only; no actual assessment writes based on research are authorized by this step.
- Keep production deployment and A reassessment separate, after explicit approval and successful comparison. A D1 free quota can make the app temporarily unavailable; keep backup/export and monitoring in place.

Current local verification uses actual SQLite for SQL semantics plus simulated D1/Access bindings, not the user's live database. A real Cloudflare smoke test, schema application and data export/import remain pending.
