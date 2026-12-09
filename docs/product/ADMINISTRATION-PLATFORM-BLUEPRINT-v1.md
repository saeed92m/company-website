# Website Administration Platform — Product & Architecture Blueprint

- **Status:** Proposed baseline for phased implementation; not a production authorization.
- **Version:** 1.0
- **Date:** 2026-12-09
- **Owner:** CEO / Product Owner
- **Repository:** `saeed92m/company-website`
- **Related scope:** Issue #158; ADR-0009; PR #137 (security foundation; not yet accepted or deployed).

## 1. Executive decision

Build a standalone administration platform for the corporate website. It must operate without Company-Platform. Keep a documented, versioned API boundary so Company-Platform can later become the enterprise identity and operating-system authority without a rewrite.

The product is not a single CRUD dashboard. It is a modular business application with shared identity, authorization, workflow, audit, document, notification, search, reporting, and integration services.

The public website remains Astro static output on GitHub Pages. Do not move the public site to a server-rendered host only to add administration. Privileged functions must run behind authenticated server-side APIs or Supabase Edge Functions. The browser must never connect to privileged database operations.

This document defines target requirements. It does not claim that modules, tables, API endpoints, workflows, accounts, or controls already exist.

## 2. Source hierarchy and conflict resolution

Use this order when facts conflict:
1. Current owner-approved project instructions and explicit decisions.
2. Current repository `main`, accepted ADRs, and current handbook.
3. Approved issues and reviewed pull requests.
4. Supplied company records and CV, within their stated dates and scope.
5. Proposals and historical project notes.

Important distinctions:
- The supplied company profile and CV document six public activity areas. Current internal project direction identifies eight strategic areas: Astronomy, Aerospace, Remote Sensing, Energy, Artificial Intelligence, Motorsport, Microbiology & Biotechnology, and Sports Science & Human Performance.
- The eight-area internal taxonomy must be configurable. Do not publish the two additional areas, or describe them as registered statutory scope, until the owner approves the public content and the legal position is checked.
- The supplied company profile identifies the current legal entity as a limited-liability company in Tabriz. Do not present the future holding-company vision as the current legal structure.
- Alpha Linux and ZTF Classifier may be described at the approved maturity level. Do not publish their source repository links until the owner authorizes them.
- CEO and company facts must come from approved source records. Do not fabricate customers, employees, projects, contracts, certifications, facilities, equipment, revenue, or performance metrics.

## 3. Product goals

1. Give authorized administrators secure control of the website.
2. Provide a complete content lifecycle for eight locales.
3. Provide a practical CRM for lead-to-customer work.
4. Provide modular ERP capabilities for projects, tasks, procurement, inventory, contracts, people, budgets, and management reporting.
5. Enforce least privilege, separation of duties, traceability, privacy, and recovery.
6. Keep CMS content separate from operational CRM/ERP records while allowing explicit relationships.
7. Avoid duplicate identities and uncontrolled two-way synchronization with Company-Platform.
8. Keep the initial solution within free-tier constraints where possible. Do not weaken security to claim zero cost.

## 4. Non-goals and financial boundaries

Initial finance scope is management budgeting and expense control only.

Out of scope until a separate approved specification:
- Statutory accounting, tax filing/calculation, payroll, general ledger, bank connectivity, payment processing, lending, and regulated financial operations.
- Public self-registration.
- A public customer portal or supplier portal.
- A generic workflow builder that allows arbitrary code execution.
- Unrestricted file uploads or public document sharing.
- Automatic publication or translation of AI-generated content without human approval.
- Company-Platform data synchronization before ownership and API contracts are approved.

## 5. Users, roles, and authorization

### 5.1 Identity principles

- Use email + password for initial administrator sign-in.
- No public signup. Provision accounts through a verified, auditable operator process.
- Require verified email for the initial owner account. TOTP is not required for initial email/password access.
- Do not ask for passwords, TOTP codes, recovery codes, or private credentials in chat.
- Use trusted server-managed role claims or access-control records. Never trust browser-editable profile metadata.
- Every API operation checks the current session, role, resource scope, and workflow state on the server.
- Hiding a button or route is not authorization.
- Define session expiry, revocation, recovery, rate limits, and alerting before activation.
- Avoid account enumeration. Authentication errors must not reveal whether an email address exists.

### 5.2 Role catalogue

| Role | Intended responsibility | Default authority |
|---|---|---|
| Owner | CEO / final decision maker | All modules; approve critical policy and publication actions |
| Administrator | Technical administration | User and system administration within explicit owner policy |
| Content Editor | Draft and maintain content | CMS draft/edit; no final publish unless separately granted |
| Publisher / Reviewer | Review and publish content | CMS review, approval, publish, rollback |
| CRM Manager | Sales and customer operations | CRM records, assignments, pipeline, approved exports |
| Project Manager | Project delivery | Assigned projects, tasks, milestones, resources |
| Procurement Officer | Purchasing and suppliers | Supplier records, requests, purchase orders within limits |
| Finance Controller | Management budgets and expenses | Budgets, expense review, cost reporting; no statutory accounting |
| HR Manager | People operations | Approved directory and HR workflows; sensitive fields restricted |
| Support Operator | Contact and service requests | Assigned enquiries and support cases only |
| Auditor / Read-only | Independent review | Read-only access to explicitly assigned records and audit evidence |

A person may hold more than one role in a small organization. The system must still enforce separation-of-duty rules for sensitive approvals. The requester must not approve their own expense, purchase, or privileged access request when a second authorized approver is required.

### 5.3 Permission model

Use RBAC plus resource scope and policy conditions:
- Role: what action is generally allowed.
- Resource scope: which project, customer, domain, or record is accessible.
- State: which actions are allowed in the current workflow state.
- Amount/threshold: whether an approval limit is exceeded.
- Separation of duties: whether the actor can approve their own request.
- Context: sensitive export, destructive operation, or emergency access.

Permissions are explicit actions, not broad module booleans. Examples: `cms.content.create`, `cms.content.review`, `cms.content.publish`, `crm.contact.read`, `crm.export.approve`, `erp.expense.submit`, `erp.expense.approve`, `iam.role.grant`, `audit.event.read`.

Deny by default. Grant the minimum permissions required. Record every role grant, removal, and scope change.

## 6. Functional modules

### 6.1 Executive workspace

- Role-aware dashboard with real operational indicators.
- Work queues: pending approvals, overdue tasks, open enquiries, expiring contracts, procurement delays, and content awaiting review.
- Filters by period, domain, project, owner, and status.
- Saved views and scheduled reports only after notification and data-retention controls exist.
- Clearly distinguish actual, forecast, target, and sample data.
- No fake KPI, demo record, or fabricated progress percentage in production.

### 6.2 CMS and website operations

Content types:
- Localized pages, domain pages, project summaries, company profile, CEO profile, publications, announcements, FAQs, and approved policy pages.
- Navigation groups, footer links, redirects, metadata, structured data, and locale configuration.
- Media library with provenance, licence, alt text, focal point, dimensions, checksum, and usage references.
- Contact and enquiry submissions only after privacy, retention, access, and incident policies are approved.

Content workflow:
`Draft → In Review → Changes Requested / Approved → Scheduled (optional) → Published → Archived`

Requirements:
- Support fa, en, ar, ru, de, zh, fr, es.
- Store locale and direction explicitly; never infer RTL/LTR from browser settings alone.
- Keep source content, translations, and translation-review status separate.
- A missing translation must be visibly flagged. Do not silently publish machine translation as reviewed copy.
- Each content revision records author, timestamp, change summary, locale, and approval.
- Preview must use the exact pending revision and must not expose drafts publicly.
- Publish must create a reproducible snapshot and an audit event.
- Rollback creates a new revision from an earlier approved revision; do not erase history.
- Protect canonical URLs, hreflang, sitemap, redirects, and SEO metadata with automated checks.
- Use a two-person review for legal claims, company registration scope, executive biography changes, privacy notices, and other high-risk public statements.

Publication state must not be confused with product maturity. Use controlled labels such as Concept, Research, In Development, Prototype, Validated, Released, and Retired only when evidence supports the state.

### 6.3 CRM

Core records:
- Leads, people/contacts, organizations, customer accounts, opportunities, pipeline stages, activities, tasks, notes, meetings, quotations, proposals, contracts, products/services, and communication events.
- Lead source, consent/legal basis, preferred language, owner, assignment history, and relationship links.
- Duplicate detection and controlled merge with a full audit trail.

Lifecycle:
`New → Qualified → Discovery → Proposal → Negotiation → Won / Lost / Disqualified`

Requirements:
- Configurable pipeline stages with explicit entry/exit criteria.
- Record ownership and team visibility.
- Next action, due date, reminders, and activity history.
- Link opportunities to projects, proposals, contracts, and approved invoices/expenses only where those modules exist.
- Track consent, communication preferences, retention date, and deletion/restriction requests.
- Search, filters, saved views, bulk changes with preview, and export approval.
- Exports must be logged, scoped, rate-limited, and restricted by role.
- No email inbox ingestion or automated marketing until a separate privacy and provider review is approved.

### 6.4 Project and work management

- Project portfolio, project charter, domain, sponsor, owner, stage, priority, risk, budget reference, and delivery status.
- Work breakdown structure, tasks, dependencies, milestones, deliverables, acceptance criteria, issues, risks, decisions, and change requests.
- Assignment, capacity, calendar, time entry, and timesheet approval.
- Project documents and revision history.
- Baselines and change history for scope, schedule, and budget.
- Status must be evidence-based: Not Started, Planned, Active, Blocked, On Hold, Completed, Cancelled.
- Do not calculate a project progress percentage unless a documented method and source data exist.

### 6.5 Procurement and supplier management

- Supplier register, contact and qualification status, categories, tax/legal identifiers only when necessary and protected.
- Purchase request, quotation comparison, approval, purchase order, receipt, inspection, and supplier performance.
- Configurable approval limits and conflict-of-interest declaration.
- No order is considered placed until an authorized user records a verified external confirmation.
- Store attachments securely with access control and retention rules.
- Prevent a requester from approving their own purchase when policy requires separation.

### 6.6 Inventory and asset register

- Item catalogue, SKU, category, unit, location, stock movement, reorder threshold, serial number, asset tag, custodian, warranty, maintenance, and disposal.
- Distinguish consumables, tracked inventory, equipment, software licences, and intangible assets.
- Every stock adjustment requires a reason and audit event.
- Receiving and issuing must reference an approved request or transaction.
- No assumption that the company owns a laboratory, server, instrument, or other asset without an approved record.

### 6.7 Contracts and document control

- Contract register, parties, owner, status, effective date, expiry, renewal notice, obligations, value/currency, project/opportunity links, and authorized signatory.
- Document classification, version, checksum, retention, access scope, and legal hold.
- Approval workflow before signature or external distribution.
- A file record does not prove a contract is signed or legally effective.
- Never store private keys, passwords, authentication secrets, or payment card data in document storage.

### 6.8 Management budgeting and expense control

- Annual/period budgets, cost centres, domain/project allocation, planned vs committed vs actual cost.
- Expense request, evidence attachment, review, approval, rejection, reimbursement status, and audit history.
- Purchase commitment and expense actuals must not be double-counted.
- Support multiple currencies with explicit source/date for any exchange rate.
- Approval thresholds are owner-configured and versioned.
- No bank integration, tax computation, payroll, statutory ledger, or payment execution in this phase.

### 6.9 People and HR (restricted)

- Minimum employee/contractor directory, role, team, manager, engagement status, start/end dates, onboarding checklist, and access review.
- Leave and attendance only after written policy and jurisdictional review.
- Restrict personal identifiers, compensation, health, family, and other sensitive information. Do not collect sensitive data without a clear legal and operational need.
- HR records must have narrower access than general project records.
- Offboarding must trigger access revocation review, asset return, and record-retention actions.

### 6.10 Support and enquiries

- Enquiry inbox, category, priority, assignee, status, response due date, internal note, and resolution.
- Separate public-submitted text from trusted internal instructions.
- Apply spam controls, input validation, rate limits, and safe rendering.
- Do not enable a public submission endpoint until privacy notice, retention period, abuse controls, and email delivery are tested.
- Business email must remain independent of website hosting.

### 6.11 Reports and audit

- Operational reports for CMS, CRM, projects, procurement, inventory, contracts, budgets, expenses, and support.
- Audit event fields: actor, effective role, action, resource type/id, timestamp, request/correlation ID, result, and minimal before/after diff where appropriate.
- Append-only audit storage; application roles cannot update or delete audit history.
- Never log passwords, tokens, MFA secrets, recovery codes, or full sensitive documents.
- Export generation and download are separate audited permissions.
- Reports must disclose data freshness, filters, timezone, currency, and calculation method.

### 6.12 System administration

- User invitations, role grants, access review, session revocation, MFA status, and account suspension.
- Integration registry, webhook status, API key metadata, retention configuration, feature flags, and health status.
- Secrets are stored only in provider-managed secret storage. Show secret status/rotation date, never the secret value.
- Destructive operations require step-up authentication, confirmation, audit event, and recoverability check.
- No arbitrary SQL console or shell execution in the admin panel.

## 7. Data architecture and ownership

Keep separate logical schemas or equivalent bounded contexts:
- `iam`: profiles, role assignments, scopes, invitations, access reviews.
- `cms`: content, locale variants, revisions, approvals, media metadata, redirects.
- `crm`: leads, contacts, organizations, accounts, opportunities, activities, consent.
- `work`: portfolios, projects, work items, milestones, time entries, risks.
- `supply`: suppliers, requests, purchase orders, receipts, stock, assets.
- `legal`: contracts, obligations, controlled documents.
- `finance_ops`: budgets, cost centres, expense requests, approvals.
- `people`: minimum people records and HR workflows.
- `support`: enquiries, cases, assignments.
- `audit`: append-only events and export logs.
- `integration`: external identifiers, outbox/inbox, webhook delivery state.

Use stable UUID primary keys, UTC timestamps, explicit currency and locale fields, foreign keys, unique constraints, indexes, and soft-delete/retention rules only where justified. Avoid storing duplicate copies of a person's identity across modules; reference a canonical internal principal.

Data ownership:
- Website Supabase is the initial authority for website admin identity and website-specific operational records.
- CMS content is owned by the website CMS until a migration is approved.
- Company-Platform is a future enterprise authority for shared company identity and cross-company records, not an automatic second writer.
- Integration must use documented, versioned API contracts and stable external IDs.
- Prefer one-way, event-driven synchronization with idempotency and reconciliation. Do not create uncontrolled two-way sync.
- Define system of record, field ownership, conflict handling, deletion propagation, and recovery before each integration.

Do not create production tables until the existing remote migration history, repository migration baseline, grants, RLS, backup, and restore procedure are reconciled.

## 8. Backend and application architecture

Target request path:
`Browser → Static Admin UI → Supabase Auth session → Protected Edge Function/API → Domain service → Postgres with RLS → Audit event`

- Keep the public Astro site static.
- The admin UI can be a protected, separately bundled route/application served as static assets. It must contain no privileged data at build time.
- Use Supabase Auth email/password. Keep the public publishable key in the browser and enforce owner-only access through database RLS.
- Every server-side endpoint must verify JWT, trusted owner role, private allowlist, permission, resource scope, and workflow state. TOTP is not required for the initial owner login.
- Keep platform JWT verification enabled where supported and also validate the user and authorization claims in the function.
- Use publishable client keys only in browser code.
- Never use service-role/secret keys in browser code, static build variables, public GitHub Actions logs, or client requests.
- Use database RLS as a second enforcement layer. Functions must not bypass RLS casually.
- Use transactional operations for approvals, inventory movements, budget commitments, and publication state changes.
- Use idempotency keys for retryable writes.
- Use an outbox pattern for events and integrations.
- Use pagination and bounded query limits. Do not return unrestricted tables to the browser.
- Use signed, short-lived object URLs for private documents.
- Add request correlation IDs and structured, redacted logs.

## 9. Security, privacy, and abuse controls

Threat model must cover:
- Credential stuffing, brute force, account enumeration, phishing, MFA fatigue, recovery abuse, stolen sessions, role escalation, insecure direct object references, RLS mistakes, injection, stored XSS, CSRF where applicable, malicious uploads, export exfiltration, webhook spoofing/replay, supply-chain compromise, insider misuse, and backup compromise.

Minimum controls:
- Use a strong password and verified owner email for the initial release. TOTP and step-up verification are deferred optional enhancements.
- Verified invitations; no public registration.
- Rate limits by identity, IP, and action, with generic responses and alerting.
- Secure, HttpOnly cookie session design if a server session proxy is introduced; otherwise follow the provider's documented token storage and XSS protections. Do not invent a custom token protocol.
- Strict CORS allowlist for browser use; CORS is not authentication.
- CSRF protection for cookie-authenticated mutation endpoints.
- Content Security Policy and security headers at the hosting/edge layer where supported.
- Input validation with schemas; output encoding; safe Markdown/HTML sanitization.
- File type/size limits, malware scanning where available, private buckets, and least-privilege signed URLs.
- Encryption in transit and provider-managed encryption at rest.
- Secrets rotation and no secret values in logs.
- Data minimization, purpose limitation, retention schedule, access/correction/deletion handling, and privacy notice.
- Backup encryption, off-platform storage, access control, and tested restore.
- Incident response and access revocation procedure.
- Independent security review before production activation.

## 10. Localization, accessibility, and usability

- Eight locales: fa, en, ar, ru, de, zh, fr, es.
- Correct RTL for Persian and Arabic; LTR for other configured locales.
- Locale-aware dates, digits, timezones, currency, number formats, pluralization, and validation messages.
- Do not mix display formatting with stored values.
- WCAG 2.2 AA target for admin UI.
- Full keyboard access, visible focus, semantic labels, screen-reader status announcements, accessible tables, dialogs, validation, and error summaries.
- Responsive layout for phone, tablet, laptop, and large desktop.
- Dense tables must provide mobile alternatives, not force page-wide horizontal scrolling.
- Support reduced motion and high zoom.
- Test real workflows with keyboard and assistive technology; automated axe checks alone are not acceptance.

## 11. Reliability, operations, and cost

- Environments: local development → preview/staging → production.
- Production changes require reviewed migrations, backups, release notes, smoke tests, and rollback plan.
- Database migrations are immutable, ordered, reviewed, and tested against a clean database and a restored copy.
- Define RPO/RTO with the owner before launch; do not promise recovery times without a tested design.
- Monitor authentication failures, authorization denials, function errors, database availability, queue age, webhook failures, storage growth, and backup age.
- Keep a runbook for incident response, account recovery, restore, rollback, and service degradation.
- Free tiers may pause projects, limit compute, storage, email delivery, logs, or function usage. Re-check current limits before launch. If a free tier cannot meet security or availability requirements, mark the feature blocked; do not silently add paid dependencies or reduce controls.
- GitHub Pages remains the public static host. Supabase is a separate backend dependency. Business email remains independent of website hosting.
- No production deployment or schema mutation is authorized by this blueprint.

## 12. API and integration conventions

- Version APIs under `/api/v1` or a versioned Edge Function contract.
- Use explicit request/response schemas and stable error codes.
- Require authentication and permission checks on every non-public endpoint.
- Use idempotency for mutations and correlation IDs for tracing.
- Webhooks require signature verification, timestamp tolerance, replay protection, retry policy, and dead-letter handling.
- Publish an API catalogue and change log.
- Company-Platform integration must define identity mapping, source-of-truth per entity, scopes, event contracts, revocation, conflict resolution, and failure recovery before implementation.

## 13. Delivery plan and gates

### Phase 0 — discovery and reconciliation
- Inspect current main, all open admin-related PRs, ADRs, current branch divergence, CI, tests, Supabase project settings, migrations, RLS, functions, backups, and access.
- Review PR #137 line by line. Rebase or recreate only after its changes and current main are reconciled.
- Confirm the exact approved administrator identities privately through a secure owner-controlled process. Do not put personal email addresses in public documentation.
- Produce current-state inventory, threat model, role matrix, data catalogue, and architecture decision.

**Exit:** no unresolved architecture conflict; no production changes.

### Phase 1 — identity and security foundation
- Confirm Auth provider settings, email verification, password policy, session lifetime, rate limits, recovery, and owner provisioning. MFA is not an initial login requirement.
- Implement email/password login, logout, session expiry, access review, and revocation. TOTP enrollment is deferred.
- Implement protected API middleware and negative integration tests.
- Implement append-only audit events before any privileged mutation.

**Exit:** anonymous, ordinary-user, AAL1, revoked-session, wrong-role, and wrong-scope tests all deny access; owner/admin flows pass end-to-end.

### Phase 2 — CMS vertical slice
- Implement one content type end-to-end: draft, localized revisions, preview, review, publish, audit, and rollback.
- Add media metadata and secure storage policy.
- Validate all eight locale routes and SEO output.

**Exit:** no draft leakage; revision recovery and permissions verified.

### Phase 3 — CRM
- Deliver lead/contact/organization/opportunity pipeline, activities, assignment, consent, and audited export.
- Validate duplicate handling, retention, and access scope.

### Phase 4 — project and work management
- Deliver projects, tasks, milestones, dependencies, resource assignments, time entry, risks, and reports.

### Phase 5 — procurement, assets, contracts
- Deliver supplier lifecycle, purchase requests/orders, receiving, inventory movements, asset register, contract register, and approvals.

### Phase 6 — finance operations and people
- Deliver management budgets, cost centres, expense requests, approval limits, and project/domain cost reports.
- Add restricted HR directory and onboarding only after policy approval.

### Phase 7 — integration and optimization
- Define Company-Platform contracts and identity mapping.
- Add controlled event delivery, reconciliation, reporting, observability, and operational automation.

### Phase 8 — production acceptance
- Functionality and regression.
- Responsive and real-device QA.
- WCAG 2.2 AA manual and automated review.
- Eight-locale and RTL/LTR review.
- SEO and performance.
- Threat-model closure and penetration testing appropriate to scope.
- RLS and authorization tests.
- Backup/restore and rollback drills.
- Privacy/legal approval and support operations.
- Owner's explicit production release approval.

No phase is complete because its screens exist. Completion requires working persistence, authorization, audit evidence, regression tests, recovery, and documented acceptance.

## 14. Definition of Done

A module is complete only when:
- Its data model, API contract, permissions, workflow, and owner are documented.
- Migrations are reviewed and reversible or have a tested forward-recovery plan.
- RLS and API authorization tests cover positive and negative identities.
- Audit events cover all sensitive actions.
- Input validation, error handling, pagination, and rate limits exist.
- Accessibility, responsive, localization, and security tests pass.
- Backup and recovery implications are documented and tested.
- CI passes on the exact commit.
- Documentation and changelog are updated.
- No unapproved production deployment or data mutation occurred.

## 15. Think-tank review protocol

The existing project think-tank charter defines specialist roles and structured review methods. Use those roles as simulated expert perspectives, not as claims that real people were consulted.

Required review passes for each major decision:
1. Product and systems architecture: scope, user value, boundaries, and sequencing.
2. UX research and service design: user journeys, cognitive load, error prevention, and accessibility.
3. Software and integration architecture: data ownership, APIs, migration, and future Company-Platform integration.
4. Security and privacy Red Team: abuse cases, privilege escalation, data exposure, recovery, and insider risk.
5. QA/SRE: testability, observability, backup, restore, rollback, and free-tier constraints.
6. Domain specialists: validate relevant business and engineering terminology and workflows.
7. CEO / Product Owner: final decision and acceptance.

For every review, record: question, evidence, options, trade-offs, decision, rejected alternatives, risks, owner, and acceptance test. Do not invent consensus or claim that a real expert approved a design.

## 16. Open decisions and blockers

These items require evidence or owner policy before implementation:
- Current Supabase Auth settings and provider configuration.
- Current migration history and the canonical schema baseline.
- Existing RLS, grants, Edge Functions, storage buckets, and project-level security settings.
- Approved account provisioning and recovery operator procedure.
- Data retention periods and privacy/legal basis for CRM, HR, enquiries, and documents.
- Approval thresholds for procurement and expenses.
- Document classification and retention policy.
- Backup destination, encryption, RPO/RTO, and restore ownership.
- Which two additional strategic domains may be publicly disclosed and when.
- Whether admin should live under a dedicated subpath or a separate static app origin; the decision must consider cookies, CORS, CSP, and origin security.

Until these blockers are resolved, keep login UI and administrative data access disabled.

## 17. Current evidence snapshot

- Issue #158 records the owner-approved product scope.
- PR #137 contains a source-only admin gateway and security plan, but its branch is divergent from current main and it is not deployed.
- The current main ADR-0009 still describes the earlier proposed portal scope. Reconcile it with Issue #158 and PR #137 before accepting either as final.
- The public site remains Astro static output on GitHub Pages.
- No claim is made here that a live admin panel, CRM, ERP, production database schema, administrator account, or protected API is operational.


## Implementation update — 2026-12-09

The first usable administration slice is in src/pages/admin/index.astro. It supports email/password sign-in, a one-time owner-account setup path, and create/list/delete screens for CMS pages, CRM leads/contacts/activities, ERP projects/tasks and management expenses.

The existing website Supabase project now contains seven application tables. RLS is enabled and forced on all seven. A database trigger checks the private owner allowlist for Auth user creation and assigns the trusted owner app-metadata role. The email value is stored only in the private database schema, not in source files or the public UI. The account itself has not yet been created. Auth email-confirmation settings remain unverified.

This is the working first slice, not completion of the full CRM/ERP scope. No paid resources were created.
