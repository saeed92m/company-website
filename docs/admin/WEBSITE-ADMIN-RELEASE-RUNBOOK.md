# Website Admin — Release and Operations Runbook

- **Status:** Release preparation; the hardening change is source-only.
- **Owner:** Company Website owner.
- **Backend:** Existing Website Supabase project.
- **Frontend:** Static Astro page at `/admin/`.

## Current scope

The initial admin contains CMS pages, CRM leads, contacts and activities, ERP projects and tasks, management expenses, audit events and account security. It is a single-owner workspace. It is not the future Company-Platform Admin.

## Authentication

1. Use the allowlisted owner email and password.
2. Complete the TOTP challenge. Administrative data access requires AAL2.
3. Register a second TOTP factor on an independent device or authenticator application.
4. Do not remove the last verified factor.
5. Use the password-recovery flow only from the official `/admin/` page. Confirm the Supabase redirect allowlist and recovery email delivery before production activation.
6. Tokens are kept in page memory only. A reload requires a new sign-in.

## Data handling

- Use archive and restore instead of hard delete.
- Keep personal data limited to the fields required for the business workflow.
- Keep CRM and private business documents out of public storage.
- The expense module records management expenses only. It does not perform payments or statutory accounting.
- Audit events record actor ID, action, table, record ID and timestamp. They do not record the changed values or personal notes.

## Release gates

Do not activate the hardened frontend until all items are complete:

- [ ] Review and apply the additive hardening migration in an isolated database.
- [ ] Verify migration drift against the remote migration history.
- [ ] Run positive and negative RLS tests for `anon`, ordinary authenticated, owner AAL1 and owner AAL2.
- [ ] Verify `DELETE` and `TRUNCATE` are denied to browser roles on all operational tables.
- [ ] Verify audit rows are trigger-created and cannot be modified by the browser role.
- [ ] Verify persistent read and write rate limits, including concurrent requests and fail-closed behaviour.
- [ ] Deploy the `admin-gateway` function after the migration is accepted.
- [ ] Set `ADMIN_ALLOWED_ORIGINS` for each required preview or production origin. Use exact origins only.
- [ ] Enable Supabase leaked-password protection.
- [ ] Verify TOTP enrollment and challenge for the owner. Register a backup factor.
- [ ] Verify password reset email, redirect URL, expiry and single-use behaviour.
- [ ] Run Node tests, Astro checks, production build, sitemap validation, Deno checks and browser QA on the release commit.
- [ ] Complete accessibility checks at desktop and mobile widths, keyboard-only use and RTL rendering.
- [ ] Verify backups, restore and rollback procedures.
- [ ] Obtain explicit owner release approval.

## Rollback

1. Stop using the new panel build. Do not remove audit records or private allowlist data.
2. Roll back the frontend to the last reviewed build.
3. Disable the new Edge Function only after confirming no production frontend still depends on it.
4. Do not drop columns, tables, triggers or audit records as a routine rollback. Use a reviewed forward migration if schema correction is required.
5. Record the incident, affected commit, migration version, observed impact and recovery evidence.

## Current blockers

- The new migration has not been applied to an isolated or production database.
- The updated Edge Function has not been deployed.
- Supabase leaked-password protection is currently disabled and needs a Dashboard change.
- Project Auth MFA settings and password-recovery email delivery need an end-to-end test.
- Deno/SQL integration, browser, accessibility, backup and restore checks are not yet complete.
