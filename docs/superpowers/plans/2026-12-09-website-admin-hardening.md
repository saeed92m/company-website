# Website Admin Hardening Implementation Plan

**Goal:** Turn the initial owner-only Website Admin into a secure, maintainable operational console with a documented release path.

**Architecture:** Keep Astro static on GitHub Pages. Use one protected Supabase Edge Function as the data API, with a user-scoped JWT client, owner checks, AAL2 and database RLS. Keep Company-Platform separate until a versioned integration contract is approved.

**Tech Stack:** Astro, browser JavaScript modules, Supabase Auth, Supabase Edge Functions, PostgreSQL RLS, Node test runner.

**Spec:** `docs/adr/0010-standalone-website-administration-platform.md`, `docs/adr/0011-website-admin-data-boundary-and-rls.md`, Issue #158.

## Global Constraints

- Never deploy or mutate production as part of branch implementation.
- Never store service-role or secret keys in browser code or Git.
- Keep public signup disabled and preserve the private owner allowlist.
- Require owner identity and AAL2 at the API and database layers.
- Use allowlisted tables and fields, bounded queries and server validation.
- Use archive and restore instead of hard deletion.
- Preserve RTL, keyboard navigation and responsive layout.
- Keep CRM and ERP data out of the public website build and public storage.

## Review Focus

- Owner AAL1 session must not access operational data.
- Unknown resource names, fields, sorting and search patterns must not reach database queries.
- Concurrent write requests must not bypass persistent rate limits.
- Archive and restore must create immutable audit metadata.
- Losing the primary TOTP device must not encourage disabling MFA; keep a separate backup factor.

## Tasks

1. Replace the initial admin page with the responsive owner workspace, login, recovery, TOTP, security settings, CMS/CRM/ERP forms, audit view and archive/restore.
2. Extend the existing Edge Function with an explicit resource registry, claim checks, bounded CRUD, safe errors and rate limiting.
3. Add a migration for AAL2 RLS, archived records, audit events, rate-limit state and missing foreign-key indexes.
4. Add deterministic policy and UI regression tests before implementation changes; run the complete Node suite.
5. Document the architecture decision and release runbook.
6. Open a draft PR and use CI/browser results to decide the next engineering task. Do not merge or deploy until release gates pass.
