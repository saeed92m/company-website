# ADR-0012 — Website Admin Security and Operational Hardening

- **Status:** Proposed for review; not deployed.
- **Date:** 2026-12-09
- **Decision owner:** CEO / Product Owner
- **Related:** ADR-0010, ADR-0011, Issue #158, Website Admin Hardening PR.

## Context

The initial Website Admin provides an owner login and seven operational tables. The owner has used the live login successfully. The current static Astro page is served by GitHub Pages. The administration data plane is hosted by the existing Website Supabase project.

A read-only inspection found seven application tables with RLS enabled and no application records. The current authenticated database role also had `DELETE` and `TRUNCATE` privileges on the operational tables. RLS does not limit `TRUNCATE`. The existing Edge Function checked authentication and owner role but did not provide the complete administrative data API. Authentication settings and leaked-password protection require additional release checks.

## Decision

1. Keep the public Astro website static and keep Website Admin separate from Company-Platform Admin.
2. Keep the current owner-only email/password identity. Disable public registration. Do not hard-code the owner email or secrets in the browser or repository.
3. Require a server-verified owner role from `app_metadata`, a matching private owner allowlist entry through RLS, and `aal2` for administrative API and database access.
4. Use the existing `admin-gateway` Edge Function as the only data API for the browser. Use a user-scoped Supabase client. Do not use a service-role or secret key in the browser.
5. Use a closed resource registry. Do not accept table names, column names, filter expressions, or sort expressions as arbitrary client input.
6. Validate all create and update payloads on the server. Bound payload size, search length, page size and offset. Escape `LIKE` metacharacters.
7. Do not expose hard-delete operations in the Website Admin. Archive records and support restore. Remove `DELETE` and `TRUNCATE` privileges from `anon`, `authenticated` and `PUBLIC` for the seven operational tables.
8. Require AAL2 through restrictive RLS policies, in addition to the existing owner policy.
9. Record metadata-only audit events from database triggers. Do not put record contents, contact details or notes into the audit event table. The browser role may read audit events but may not insert, update or delete them.
10. Apply persistent per-owner request limits in PostgreSQL. Fail closed if the rate-limit function is unavailable.
11. Support two independent TOTP factors where possible. Do not allow deletion of the last verified factor. Supabase does not provide project-user MFA recovery codes; the owner must preserve a separately stored backup factor.
12. Keep finance scope to management budgets and expense tracking. Do not describe this module as statutory accounting, tax, payroll, banking or payment processing.
13. Keep private CRM, people, contract and operational documents out of the public `site_assets` bucket.

## Consequences

- The UI requires AAL2 before it can read or change operational records.
- Owner sessions do not persist in browser storage. A page reload requires a new sign-in.
- A missing migration or unavailable rate-limit function blocks data access. This is intentional fail-closed behaviour.
- An archive is reversible. Permanent deletion requires a separate, reviewed retention and disposal process outside this UI.
- The migration and Edge Function remain source-only until they pass isolated database tests, CI, browser tests and the documented release gates.

## Validation required before activation

- Verify the isolated migration against the current production schema and remote migration history.
- Test anonymous, ordinary authenticated, owner AAL1, owner AAL2, revoked, expired and stale-role sessions.
- Verify that `DELETE` and `TRUNCATE` fail for `anon` and `authenticated`.
- Verify audit-trigger writes, immutability, actor attribution and rollback behaviour.
- Test rate-limit thresholds, concurrent requests and fail-closed behaviour.
- Test TOTP enrollment, challenge, verification, backup factor and last-factor protection.
- Test password recovery delivery and redirect allowlist.
- Enable leaked-password protection in Supabase Auth settings.
- Run repository CI, Deno checks, browser QA, accessibility checks, backup and restore validation.
- Obtain explicit owner approval before applying production migration or deploying the Edge Function.
