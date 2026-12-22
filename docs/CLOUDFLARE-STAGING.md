# Freedom Bits: independent Cloudflare D1 staging

This is a separate, owner-only test deployment. The original ChatGPT Site and its R2 records remain intact. Do not deploy to the existing production Worker `freedombits` or to the managed Site as part of this setup.

## Architecture

The staging entrypoint (`src/hosting/cloudflare.mjs`) uses a dedicated GitHub OAuth app with PKCE (S256), signed short-lived state, and an allowlist of one numeric GitHub user ID. It validates the exact staging host and same-origin POST requests. Incoming managed-Site identity headers are ignored and a server-selected owner namespace is supplied instead. Missing OAuth configuration fails closed. Session cookies are Secure, HttpOnly and SameSite=Lax, expire after eight hours, and point to server-side D1 session records. Session identifiers are signed and stored only as hashes in D1; logout revokes them. No GitHub access or refresh tokens are persisted. The existing managed Site entrypoint remains unchanged.

The D1 adapter implements the existing JSON-document storage interface, including metadata, ETags, conditional writes, key-prefix pagination and bulk reads. One SQL table preserves the original report formats and revision keys. No domain weights or selection rules are changed. Native normalized tables can be introduced later if needed, rather than rewriting the report schema during hosting migration. Conditional single-row writes are atomic. Existing multi-alias operations still use sequential writes and are not cross-object transactions; a full reconciliation is required after interrupted multi-record writes.

D1 Free enforces its account storage/read/write limits. The expected database maximum on Workers Free is 500 MB. Monitor actual storage and row usage in D1 Metrics. Stay on Workers Free; do not activate R2 or upgrade to paid services. The local adapter also rejects records above 1.8 MB (D1 row-size safety margin).

## Dashboard prerequisites (owner does these)

1. Confirm the existing D1 database `freedombits-staging` (its ID is recorded in `wrangler.staging.jsonc`). IDs are identifiers, not credentials.
2. Create a second Worker named `freedombits-staging` using the Hello World placeholder. Do not replace the `freedombits` production placeholder.
3. Do not activate Cloudflare Zero Trust or register a payment card. In the staging Worker's Domains settings keep the staging URL enabled and disable Preview URLs. The application itself denies unauthenticated data access; the placeholder is not a deployed private app.
4. Register a **new dedicated OAuth App**, not a GitHub App, at https://github.com/settings/applications/new:
   - Application name: FreedomBits Staging
   - Homepage URL: https://freedombits-staging.dhanvantari.workers.dev
   - Authorization callback URL: https://freedombits-staging.dhanvantari.workers.dev/auth/callback
   - Leave Device Flow disabled. Do not request any repo, email or write permissions. The login app is separate from Cloudflare's GitHub build integration.
5. Generate a client secret on that GitHub OAuth App settings page. In the **staging Worker only**, Settings → Variables and Secrets, configure:

   | Name | Type | Value |
   | --- | --- | --- |
   | GITHUB_CLIENT_ID | Text | OAuth App Client ID |
   | GITHUB_CLIENT_SECRET | Secret | OAuth App Client Secret |
   | OWNER_GITHUB_ID | Text | Verified numeric GitHub account ID (not username) |
   | SESSION_SECRET | Secret | Random 32 bytes encoded as unpadded base64url (43 characters) |

   Keep the GitHub client secret and session secret out of chat, Git, and logs. Generate the session secret locally with Node.js (no internet needed):

   ```sh
   node -e "console.log(require('node:crypto').randomBytes(32).toString('base64url'))"
   ```

   Copy the output directly into the Cloudflare secret field. If the browser setup doesn't permit configuring variables ahead of deploy, deploy the fail-closed code and configure variables before testing. Preserve dashboard variables/secrets on subsequent deploys; check that the deploy configuration does not remove them. The checked-in STAGING_ORIGIN is the exact HTTPS staging site. Changing SESSION_SECRET invalidates all prior sessions; do not reuse production OAuth credentials or session secret.
6. Apply both D1 migrations, `0001_object_store.sql` then `0002_auth_sessions.sql`, only to the staging database. The second creates only a session table and expiry index. No live R2 objects are imported.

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

Only execute the last two commands after confirming the exact staging database, Worker and OAuth configuration. Never paste an API token into chat or Git. The normal managed Site build `npm run build` is separate and does not use this configuration. Do not set automatic production deployment from main yet.

## Staging verification gates

- Direct anonymous traffic and forged managed Site identity headers cannot access reports or write data.
- Sign in with the allowed owner GitHub account, verify stage panels and synthetic report writes; check SQL row counts and conditional update behavior. Confirm a second GitHub account cannot enter; verify session expiry, cookie attributes, sign-out at /auth/logout (confirmation form), and revoked-session denial. Confirm preview URLs are disabled. The live OAuth flow requires the owner to authorize the dedicated app.
- Load and rank a full synthetic 53-company data set and inspect D1/Worker free-plan resource metrics.
- Confirm links target staging, not the original Site.
- External MCP access still needs its own properly authorized integration; the staging Worker does not implement ChatGPT connector OAuth or accept external API credentials. Browser POSTs are same-origin only.
- Export private R2 data through a separately authorized, owner-authenticated export mechanism. Verify counts, checksums, all report aliases, historical records, preferences, technical readings, selection lock, and the old-to-new owner namespace mapping. The original R2 storage remains primary until validated. Import to staging only; no actual assessment writes based on research are authorized by this step.
- Keep production deployment and A reassessment separate, after explicit approval and successful comparison. A D1 free quota can make the app temporarily unavailable; keep backup/export and monitoring in place.

Current local verification uses actual SQLite for SQL semantics plus simulated D1 bindings and mocked GitHub OAuth responses, not the user's live database. A real Cloudflare smoke test, schema application and data export/import remain pending.
