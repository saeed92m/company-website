# ADR-0010 — Standalone Website Administration Platform

- **Status:** Accepted for phased implementation; production activation is not approved.
- **Date:** 2026-12-09
- **Decision owner:** CEO / Product Owner
- **Related:** ADR-0009, Issue #158, PR #137, PR #159.

## Context

The public website is implemented with Astro static output and GitHub Pages. GitHub Pages does not provide a trusted server runtime for password verification, privileged authorization, or database mutations.

The owner requires a website administration panel that operates independently from Company-Platform. The panel must include website CMS, CRM, and a modular ERP. A future Company-Platform integration must use documented APIs and explicit data ownership.

The current website Supabase project is active. A read-only inventory on 2026-12-09 found:
- No public application tables.
- No Auth users.
- One recorded remote migration.
- No deployed Edge Functions.
- No custom RLS policies returned by the policy inventory.
- One public `site_assets` storage bucket.
- Auth provider and account-security settings remain unverified.

PR #137 contains a source-only admin gateway candidate. Its branch is divergent from current `main`, and the PR diff requires privacy and scope reconciliation before reuse.

## Decision

### 1. Product boundary

- Build a standalone administration application for Company-Website.
- Do not make the admin panel dependent on Company-Platform.
- Keep the Company-Website and Company-Platform repositories and Supabase projects separate.
- Design a future versioned API boundary for Company-Platform integration.
- Do not synchronize identities or business records until field ownership, system of record, conflict resolution, revocation and recovery are documented.

### 2. Public frontend and backend

- Keep the public website on Astro static output and GitHub Pages.
- Do not move the public website to server rendering only to provide admin functionality.
- All privileged operations must use protected server-side APIs or Supabase Edge Functions.
- Browser code may contain only public client configuration.
- Never expose service-role keys, secret keys, private credentials, or unrestricted database access to the browser.
- Enforce authorization in both API functions and database RLS policies.

### 3. Initial administrator authentication

- Use email + password.
- Disable public registration.
- Provision administrator accounts through a secure, verified, auditable owner-controlled process.
- Require verified email for the initial owner account. TOTP is not required for initial email/password access.
- Do not authorize from browser-editable user metadata.
- Use server-managed role assignments.
- Apply rate limits, generic authentication errors, session expiry, revocation and documented recovery.
- Do not implement username resolution in the initial release.
- Do not enable login or protected data access until the authentication and authorization release gates pass.

### 4. Administration modules

The target product includes:
- Executive workspace and approvals.
- CMS and localized content lifecycle.
- CRM for leads, contacts, organizations, opportunities, activities, proposals and contracts.
- Project and work management.
- Procurement and supplier management.
- Inventory and asset register.
- Contract and document control.
- Management budgeting, cost centres and expense control.
- Restricted people/HR workflows.
- Support and enquiry handling.
- Reports, audit and system administration.

Initial finance scope excludes statutory accounting, tax, payroll, general ledger, banking and payment execution. These require separate specifications and approval.

### 5. Data and storage boundaries

- Separate CMS content from CRM/ERP operational records.
- Use bounded contexts for identity, CMS, CRM, work, procurement, assets, contracts, finance operations, people, support, audit and integrations.
- Establish canonical migrations and data ownership before creating production tables.
- Every application table must have reviewed grants, RLS policies and positive/negative authorization tests.
- The existing public `site_assets` bucket is only for approved public assets. Private business documents require separate private storage, RLS and short-lived signed URLs.
- Record sensitive actions in append-only audit storage.

### 6. Localization and domain taxonomy

- Support Persian, English, Arabic, Russian, German, Chinese, French and Spanish.
- Support correct RTL for Persian and Arabic and LTR for other configured locales.
- Use an internal configurable taxonomy for eight strategic domains: Astronomy, Aerospace, Remote Sensing, Energy, Artificial Intelligence, Motorsport, Microbiology & Biotechnology, and Sports Science & Human Performance.
- The supplied company profile documents six public activity areas. Do not publish additional domain claims or describe them as registered statutory scope until separately approved and verified.

### 7. Delivery and release

Deliver in phases:
1. Reconcile current repository, ADR-0009, PR #137 and Supabase state.
2. Implement and test email/password identity, recovery, authorization and audit. TOTP is deferred.
3. Deliver a CMS vertical slice.
4. Deliver CRM.
5. Deliver project and work management.
6. Deliver procurement, assets and contracts.
7. Deliver management budgeting/expenses and restricted people workflows.
8. Define and test Company-Platform integration.
9. Complete production acceptance.

The owner explicitly authorized a zero-cost additive database migration and an initial admin UI. The migration is applied to the existing website Supabase project; no paid resource or new project was created. Each requires a reviewed change, evidence and explicit release approval.

## Consequences

- The website can remain static and low-cost for public content.
- Administration depends on a separate backend service and its availability.
- The initial admin panel will not be available until authentication, database, audit, privacy, backup and recovery controls are verified.
- A full CRM/ERP requires staged implementation and ongoing operational ownership.
- Free-tier limits may block some capabilities. Security controls must not be weakened to fit a free tier.
- ADR-0009 remains the historical record for the earlier portal proposal. This ADR governs the owner-approved standalone website administration product. Reconcile any conflicting implementation details before code reuse.

## Reconsideration triggers

Revisit this ADR if:
- Company-Platform becomes the approved shared identity and operating-data authority.
- The public site moves to a server-rendered host.
- A new privacy, legal, security, cost or operational requirement changes the backend boundary.
- The owner changes the approved module or financial scope.


## Implementation addendum — 2026-12-09

The initial admin route is /admin/. It uses Supabase email/password Auth and the public publishable key. The first-account setup is restricted by a database trigger that reads the private owner allowlist; the trigger assigns the trusted owner role. All seven initial CMS/CRM/ERP tables have RLS enabled and forced. The first account has not yet been created. The initial release does not require TOTP.
