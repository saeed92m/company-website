# ADR-0011: Website Administration Data Boundary and RLS Strategy

- **Status:** Implemented for the initial owner-only CMS/CRM/ERP schema; broader model remains proposed.
- **Date:** 2026-12-09
- **Decision owners:** CEO / Product Owner and designated technical owner.
- **Related:** ADR-0010, Administration Platform Blueprint v1, Admin Data Model v1, Issue #158, PR #160.

## Context

The website's Supabase project is active but has no public application tables, no deployed Edge Functions, no Auth users, and no custom RLS policies in the inspected inventory. A remote migration exists and its source has been restored to the repository for traceability. The public website remains a static Astro application.

The administration platform requires private CMS drafts, immutable revisions, approvals, audit events, and later CRM/ERP records. A permissive or generic `authenticated` policy would expose records to any signed-in identity. A public storage bucket cannot hold private operational documents.

## Decision

1. Keep the public website static and separate from the administration data plane.
2. Use the existing website Supabase project for the future website admin backend. Do not mix Company-Platform data or identity stores.
3. Treat the CMS as the first data vertical slice. CRM and ERP each require separate data dictionaries, lifecycle models, privacy reviews, and RLS test matrices.
4. Require RLS on every table in an exposed schema. Default to no anonymous access.
5. Require a trusted server-managed `app_metadata.roles` owner claim and a matching private owner-allowlist record for initial password-based administration.
6. Apply the the owner authorization claim requirement through a restrictive RLS policy, in addition to table-specific role and resource policies.
7. Do not authorize from `user_metadata`, browser state, hidden UI controls, or caller-supplied actor IDs.
8. Keep drafts and private files private. The current public `site_assets` bucket is limited to public website assets and is not an administrative document store.
9. Keep revision history and audit events append-only. Rollback creates a new revision.
10. Do not introduce a service-role key into the browser or repository. Prefer user-scoped operations with RLS. Any future privileged Edge Function must have a documented key-management, authorization, and audit design.
11. Do not apply DDL until the remote migration history is reconciled, an isolated database is available, and positive and negative policy tests pass.

## Consequences

- The initial schema will take longer to build than an unrestricted CRUD schema, but access boundaries are testable.
- Role revocation and JWT freshness must be tested. Server-side revalidation and session revocation are required for sensitive operations.
- Public content delivery requires a separate reviewed interface that returns only approved published snapshots.
- CRM/HR/contract data must not be stored in public buckets or exposed to anonymous users.
- A separate isolated Supabase branch is required to validate the schema before production. Its current quoted compute charge is US$0.01344/hour; no branch is created without explicit cost approval.

## Rejected alternatives

- **Direct browser-to-database admin access without RLS:** rejected; authentication alone is not authorization.
- **One public CRUD API using a service-role key:** rejected; it creates a high-impact privileged boundary and requires strong server-side authorization and audit controls.
- **Public bucket for all media:** rejected; drafts and operational attachments are private.
- **Build all CMS/CRM/ERP tables in one migration:** rejected; each domain has different privacy, lifecycle, approval, and retention requirements.
- **Apply schema changes directly to production:** rejected until isolated validation and rollback evidence exist.

## Validation required

- Reconcile local and remote migration histories.
- Validate RLS for anonymous, ordinary authenticated, admin-AAL1, admin-the owner authorization claim, owner-the owner authorization claim, revoked, expired, and stale-role sessions.
- Test IDOR, cross-scope access, self-approval, audit immutability, and private storage access.
- Run Supabase security/performance advisors.
- Verify backup, restore, rollback, and incident response.
- Obtain owner approval before production DDL or Auth configuration changes.


## Implementation record — 2026-12-09

Migration 20261209120000_website_admin_core.sql is recorded in the existing Supabase project as 20261209083652 website_admin_core. It created seven tables: admin_cms_pages, crm_leads, crm_contacts, crm_activities, erp_projects, erp_tasks, and erp_expenses. Supabase inventory confirms RLS is enabled on all seven. No rows were seeded. The owner Auth trigger restricts new identities to the approved email and assigns the owner app-metadata role. The actual owner Auth user is not yet provisioned.
