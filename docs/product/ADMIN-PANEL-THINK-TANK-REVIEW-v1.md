# Think-Tank Review — Website Administration Platform

- **Status:** Completed as a structured internal design review; not a substitute for approval by real external specialists.
- **Date:** 2026-12-09
- **Related:** Issue #158; PR #137; PR #159; `ADMINISTRATION-PLATFORM-BLUEPRINT-v1.md`
- **Decision owner:** CEO / Product Owner

## 1. Review method and limits

This review applies the specialist perspectives in the existing Company-Website think-tank charter. It uses product, architecture, UX, security, privacy, QA, reliability, and domain-specific review lenses.

The named roles below are simulated analytical perspectives. No claim is made that 24 or 26 real people attended a meeting, reviewed code, or approved this design. External legal, security, accounting, HR, and domain-expert sign-off remains outstanding where required.

Review sequence:
1. Confirm owner scope and repository evidence.
2. Identify architecture and source-of-truth conflicts.
3. Review user journeys and module boundaries.
4. Perform security Red Team / pre-mortem.
5. Review data protection, reliability, cost and operability.
6. Record decisions, open risks and acceptance tests.

## 2. Executive findings

| Finding | Severity | Decision |
|---|---|---|
| Static GitHub Pages cannot enforce admin authorization or run privileged backend operations | Critical | Keep static public frontend; use protected server-side API/Edge Functions |
| PR #137 contains a useful source-only gateway but diverges from current main | High | Reconcile before reuse; do not merge/deploy as-is |
| PR #137 includes personal administrator mailbox identifiers in a public repository diff | High | Remove personal identifiers from source-controlled docs; provision accounts privately |
| Main ADR-0009 describes an earlier portal scope and does not match Issue #158 | High | Reconcile ADR before implementation |
| Existing PR #137 plan uses some older identity language; Issue #158 specifies email/password | Medium | Email/password is the initial login identifier; no username resolver in phase 1 |
| The old think-tank charter has six domain reviewers, while current internal direction has eight strategic domains | Medium | Keep 18 core roles; extend domain review coverage to eight when charter is next revised |
| Company profile/CV documents six public activity areas; current project direction lists eight strategic areas | High | Make domain taxonomy configurable; public disclosure and legal scope require owner/legal review |
| CRM, HR and enquiry records contain personal data | High | Data minimization, purpose, access scope, retention and deletion controls are blockers |
| ERP scope can become a costly accounting system if not bounded | High | Start with management budgeting and expense control; exclude statutory accounting/payroll/payment execution |
| A dashboard can appear complete without reliable workflows or controls | High | Acceptance requires persisted records, server authorization, audit, recovery and negative tests |

## 3. Specialist review notes

### Product and enterprise architecture
- Separate website administration from Company-Platform.
- Use bounded contexts for CMS, CRM, work, procurement, finance operations, people, support, audit and integration.
- Keep one system of record per entity. Do not synchronize shared records in both directions without conflict rules.
- The admin panel must work as a standalone product before integration.
- Do not let a broad “ERP” label silently expand the finance scope.

### Product management and PMO
- Deliver vertical slices, not disconnected screens.
- Prioritize security foundation, then CMS, then CRM, then work management and operational ERP.
- Each module needs an owner, workflow, acceptance criteria, risk list and release gate.
- Keep a visible backlog for deferred features and owner-dependent decisions.
- No progress percentage without a measurable baseline.

### UX research and service design
- Separate first-time administrator onboarding from daily operations.
- Use a role-aware landing page and task queues.
- Provide safe defaults, confirmation for destructive actions, clear validation, undo/recovery where possible, and visible status.
- Avoid exposing all modules to every role.
- Design dense data tables with mobile alternatives and accessible filtering.
- Validate real user journeys before final UI design; do not assume one dashboard layout fits all roles.

### Information architecture and content strategy
- Separate website content from business records.
- Provide global navigation by work domain, not by database table.
- Keep localized content, translation status, publication status and product maturity as separate concepts.
- Require review for legal claims, company profile, executive biography, policies and project maturity.
- Do not expose drafts through public URLs or static build output.

### Software and integration architecture
- Astro remains the public static site.
- Admin UI can be separately bundled, but it must use protected APIs for all privileged operations.
- Every endpoint must validate identity, role, permission, scope and workflow state.
- Use versioned API contracts, idempotency, transactional writes and correlation IDs.
- Do not expose database credentials or service-role keys.
- Use an outbox for reliable events and integration delivery.

### Security Red Team
Threat scenarios reviewed:
- Anonymous user invokes an admin endpoint directly.
- Ordinary user modifies browser state or JWT metadata to claim admin role.
- Admin has a valid session but has not completed TOTP MFA.
- Revoked or suspended account reuses an old session.
- User changes a record ID to access another customer's record.
- A content editor publishes unreviewed legal or technical claims.
- Malicious HTML/Markdown or uploaded files execute in the admin context.
- Bulk CRM export leaks contact data.
- A user approves their own purchase or expense.
- Webhook replay or forged integration event changes business records.
- Backup access is compromised.
- A privileged administrator changes their own role or erases audit evidence.

Required controls:
- Server-managed roles and per-operation authorization.
- TOTP MFA and step-up authentication for privileged actions.
- RLS plus API authorization and negative tests.
- Append-only audit records outside normal admin write permissions.
- Output encoding, HTML sanitization, upload restrictions and private storage.
- Export approval, logging and rate limits.
- Separation of duties and approval thresholds.
- Signed webhooks, replay protection and idempotency.
- Encrypted backups, separate access and tested restore.
- Alerting and documented incident response.

### Privacy and governance
- CRM consent and contact history need a defined purpose and retention period.
- HR information requires stricter access than general project data.
- Do not collect sensitive personal information unless necessary and approved.
- Contact forms must remain disabled until privacy notice, retention, spam controls and email delivery are ready.
- Provide a process for access, correction, restriction and deletion requests where applicable.
- Obtain qualified legal review for applicable Iranian and international privacy obligations before public launch.

### Accessibility and localization
- Target WCAG 2.2 AA.
- Test keyboard-only use, focus management, screen-reader announcements, zoom and contrast.
- Keep RTL and LTR behavior explicit for all eight locales.
- Localize validation, date, time, number and currency formatting.
- A translation is not “reviewed” merely because text exists in a locale file.
- Do not make color the only status indicator.

### QA and reliability
- Test permissions across anonymous, ordinary, editor, publisher, admin and owner roles.
- Test cross-project and cross-customer isolation.
- Test approval transitions, duplicate submissions, retries and concurrency.
- Verify backup and restore, not only backup creation.
- Verify rollback of application and schema changes.
- Use synthetic data only in isolated test environments and label it clearly.
- Run end-to-end tests on the exact commit proposed for release.

### Cost and operations
- Free-tier limits can affect availability, email delivery, storage, compute, logs and project pausing.
- Re-check current plan limits before selecting production architecture.
- Do not assume password recovery email is deliverable without configured email service.
- Keep business email independent of website hosting.
- If a required security control needs a paid tier, report the blocker instead of removing the control.

## 4. Domain specialist review coverage

The prior charter defined six domain reviewers. Current internal direction includes eight strategic domains. The review therefore covers eight perspectives. This does not imply that the public website is approved to advertise all eight today.

| Domain perspective | Administration implications | Content and data controls |
|---|---|---|
| Astronomy | Scientific projects, datasets, publications and candidate records | Preserve data provenance, uncertainty, validation status and publication references |
| Aerospace | Engineering projects, design reviews, tests and controlled documents | Version design artefacts; restrict sensitive technical files; record verification evidence |
| Remote Sensing | Imagery, geospatial datasets, processing jobs and customer deliverables | Track source, licence, acquisition date, coordinate reference system and processing lineage |
| Energy | Project proposals, system designs, suppliers, assets and performance records | Separate design estimates from measured operating data; preserve units and assumptions |
| Artificial Intelligence | Models, datasets, evaluation reports and deployments | Track model/data versions, evaluation evidence, limitations and approval status |
| Motorsport | Vehicle projects, components, telemetry, tests and suppliers | Keep test configuration, calibration, safety and measured results traceable |
| Microbiology & Biotechnology | Future research projects, samples, protocols and lab records | Do not enable sample/health/person-sensitive records without biosafety, privacy and traceability requirements |
| Sports Science & Human Performance | Future programs, measurements and participant records | Treat health/performance data as sensitive; require explicit purpose, consent and strict access controls |

## 5. Decisions

1. **Accept:** Standalone website admin with future Company-Platform integration.
2. **Accept:** Email/password initial login; no public signup.
3. **Defer:** TOTP MFA as an optional future enhancement. The owner selected email/password as the initial login requirement.
4. **Accept:** Protected server-side APIs and database RLS; frontend checks are not security controls.
5. **Accept:** Modular CMS, CRM, ERP and shared platform services.
6. **Accept:** Eight-locale support and explicit RTL/LTR behavior.
7. **Accept:** Eight-domain internal taxonomy with a public-disclosure gate.
8. **Accept:** Management budgeting and expense control only in the initial finance scope.
9. **Reject:** Frontend-only authentication, client-side role checks, service-role key in browser, and unrestricted database access.
10. **Defer:** Username login, public customer/supplier portal, statutory accounting, payroll, payment processing, two-way Company-Platform synchronization, and automated publishing.
11. **Block:** Production activation until email/password identity, audit, RLS, privacy, rate limits, recovery, backup/restore and end-to-end negative tests pass. TOTP is not an initial-release blocker.

## 6. Open risks and evidence required

| Risk | Evidence needed to close |
|---|---|
| Existing Supabase configuration unknown | Read-only inventory of Auth providers, policies, functions, secrets metadata, storage and project settings |
| Migration baseline not reconciled | Compare repository migration files with remote migration history and schema; document drift |
| Current RLS/grants unknown | Table-by-table policy and privilege matrix with anonymous/user/admin test identities |
| PR #137 branch divergence | Rebase or recreate on current main; rerun all required CI and security checks |
| Personal account identifiers in public PR diff | Remove identifiers and review repository exposure before merge |
| Email recovery delivery uncertain | Verified email provider, SPF/DKIM/DMARC and end-to-end recovery test |
| Data retention not defined | Approved retention schedule per CRM, HR, support and document class |
| Approval limits not defined | CEO-approved procurement and expense approval matrix |
| Public domain scope uncertain | Owner and legal review of company profile and statutory documents |
| Backup/restore objectives unknown | Owner-approved RPO/RTO, encrypted off-platform backup and restore drill |

## 7. Recommended sequence

1. Reconcile PR #137 and ADR-0009 with Issue #158.
2. Complete Supabase read-only inventory and migration/RLS review.
3. Approve the role/permission matrix and data retention rules.
4. Implement and test email/password identity, recovery, session revocation and audit persistence. TOTP remains deferred.
5. Deliver the CMS vertical slice.
6. Deliver CRM.
7. Deliver project/work management.
8. Deliver procurement, assets and contracts.
9. Deliver management budgeting/expenses and restricted people workflows.
10. Define and test Company-Platform API integration.
11. Complete production acceptance and obtain explicit owner release approval.

## 8. Final recommendation

Proceed with the blueprint in PR #159 as the product baseline, but do not merge it until the owner reviews the public-disclosure and policy decisions. Treat PR #137 as a reusable security candidate, not as production-ready code. The next engineering task should be current-state Supabase and migration/RLS inventory, followed by reconciliation of ADR-0009 and PR #137. No live database change is needed for that work.


## 9. Live Supabase read-only inventory — 2026-12-09

The connected website Supabase project was inspected using read-only project, schema, migration, function, advisor, and SQL metadata queries. No data rows were read from customer or personal-record tables. No configuration or database changes were made.

| Item | Observed result | Interpretation |
|---|---|---|
| Project | `company-website`; `ACTIVE_HEALTHY`; region `ap-south-1`; PostgreSQL 17.12 | Project is reachable for database inspection |
| Public application tables | 0 | No CMS, CRM or ERP data schema exists yet |
| Auth users | 0 rows in the Auth user table inventory | No administrator account is provisioned in this project |
| Recorded database migrations | 1: `20261014120423` / `revoke_public_execution_on_rls_auto_enable` | This is not a sufficient application schema baseline by itself |
| Edge Functions | 0 | The admin gateway from PR #137 has not been deployed |
| Custom RLS policies | No rows returned by the read-only `pg_policies` inventory query | No application RLS policy set exists; there are also no public app tables to protect yet |
| Supabase project issues/advisors | Security, performance and health checks completed; no findings returned | Useful current evidence, but not proof that the planned admin system is secure |
| Storage buckets | `site_assets` exists and is public; 2 MiB limit; SVG, PNG and WebP allowed | Suitable only for intended public website assets; do not place CRM, HR, contract or other private files here |

### Interpretation and next controls

1. The website Supabase project is provisioned, but the admin application data layer is not implemented.
2. There is no deployed Edge Function. PR #137 is source-only.
3. No administrator account exists in the inspected Auth user table. Account creation and role grants remain deferred.
4. The single remote migration must be reconciled with repository migration files and the migration history before any new DDL. Do not treat the absence of app tables as permission to create tables immediately.
5. The public `site_assets` bucket must remain separate from any future private document bucket. Private files need private buckets, storage RLS policies, short-lived signed URLs, and access audit.
6. No custom RLS policies were returned. Before the first application table is created, define policies and grants for every table and test them with anonymous, ordinary-user, and privileged identities.
7. Supabase Auth provider, email delivery, password rules, TOTP enforcement, session lifetime, rate limits and recovery settings were not exposed by this read-only inventory. These remain unverified.
8. The advisor result is a project-health signal only. It does not replace code review, API authorization tests, RLS tests, penetration testing or owner acceptance.

**Inventory result:** the backend is a clean starting point for the application schema, not an already configured CMS/CRM/ERP. No production mutation was performed.
