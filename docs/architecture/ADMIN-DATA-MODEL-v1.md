# Administration Data Model & RLS Design — v1

- **Status:** Initial owner-only CMS/CRM/ERP schema implemented; this document's expanded model remains the target design.
- **Date:** 2026-12-09
- **Owner:** CEO / Product Owner
- **Scope:** First secure CMS vertical slice, shared audit foundation, and expansion boundaries for CRM/ERP.
- **Depends on:** ADR-0010, Administration Platform Blueprint v1, Supabase live inventory.

## 1. Design decisions

1. Keep the public Astro website static. The administration data plane is separate.
2. Keep the current Company-Website Supabase project as the website backend. Do not connect or copy Company-Platform records.
3. Do not add a service-role key to browser code, repository files, or this gateway.
4. Use Supabase Auth identities. Never create a second password store or a parallel user table.
5. Keep role claims in trusted `app_metadata`, not editable `user_metadata`. Role changes must use a controlled server-side operator process and create an audit event.
6. Deny by default. All application tables in exposed schemas must have RLS enabled and explicit policies.
7. Require both a trusted admin/owner role and the owner authorization claim for administrative access. The RLS policy must be restrictive for the the owner authorization claim requirement so another permissive policy cannot bypass it.
8. Keep drafts and private media out of anonymous/public access. The current public `site_assets` bucket is not suitable for contracts, HR, CRM attachments, or draft content.
9. Preserve revisions. A rollback creates a new revision; it does not rewrite or delete historical content.
10. The owner explicitly authorized the zero-cost additive migration on the existing project. The migration passed a transaction-wrapped syntax check and was applied. Further schema changes still require tests and review.

## 2. First vertical slice: CMS

### 2.1 `public.cms_content_items`

One record per logical content item, independent of language.

| Column | Type | Rule |
|---|---|---|
| id | uuid | Primary key, generated |
| content_type | text | Allow-listed type: page, domain, project, publication, announcement, faq, policy |
| slug | text | Stable internal slug; unique per content type |
| lifecycle_state | text | draft, in_review, changes_requested, approved, published, archived |
| owner_user_id | uuid | References auth.users(id), required |
| created_at / updated_at | timestamptz | Server timestamps |
| archived_at | timestamptz | Nullable |

No company claim, project maturity, or legal-scope statement is created from defaults. Content is entered from approved source records.

### 2.2 `public.cms_content_translations`

One record per locale and content item.

| Column | Type | Rule |
|---|---|---|
| id | uuid | Primary key |
| content_item_id | uuid | FK to cms_content_items, cascade prohibited for published history |
| locale | text | One of fa, en, ar, ru, de, zh, fr, es |
| direction | text | Explicit ltr or rtl; fa/ar are rtl, other supported locales are ltr unless a future content-specific override is approved |
| title | text | Required |
| body | jsonb | Structured, validated content blocks; never arbitrary executable HTML |
| excerpt | text | Nullable |
| seo_title / seo_description | text | Nullable, length-limited |
| translation_state | text | missing, draft, machine_draft, human_review, approved |
| created_by / updated_by | uuid | References auth.users(id) |
| created_at / updated_at | timestamptz | Server timestamps |

Unique constraint: `(content_item_id, locale)`.

A machine-generated translation is never treated as approved. Missing translations remain visible in editorial work queues.

### 2.3 `public.cms_content_revisions`

Immutable snapshots of translation content.

| Column | Type | Rule |
|---|---|---|
| id | uuid | Primary key |
| translation_id | uuid | FK to cms_content_translations |
| revision_number | integer | Positive, unique per translation |
| snapshot | jsonb | Complete content/SEO/locale/direction snapshot |
| change_summary | text | Required |
| created_by | uuid | References auth.users(id) |
| created_at | timestamptz | Server timestamp |

No UPDATE or DELETE grant/policy. A rollback inserts a new revision based on a selected earlier snapshot.

### 2.4 `public.cms_content_reviews`

Approval decisions are separate from editing.

- `id`, `revision_id`, `reviewer_user_id`, `decision`, `comment`, `created_at`.
- Decisions: approved or changes_requested.
- Unique review decision per reviewer and revision, with later review rounds represented by new rows or a new revision.
- The author must not approve their own high-risk legal, identity, executive biography, privacy, or registered-scope changes.
- Enforce separation of duties in the server workflow and cover it with negative tests.

### 2.5 `public.cms_media_assets`

Metadata only; bytes remain in a private bucket.

- UUID, storage path, MIME type, byte size, checksum, dimensions, alt text per locale, provenance, licence, uploader, created timestamp, and usage state.
- Reject executable formats and enforce MIME allow-list, size limit, checksum, and image processing.
- Do not use the existing public `site_assets` bucket for private content or personal records.

## 3. Shared audit foundation

### `public.admin_audit_events`

Append-only administrative evidence.

- id (uuid), actor_user_id, event_type, resource_type, resource_id, request_id, outcome, metadata (strict allow-list), created_at.
- Do not store passwords, access tokens, MFA secrets, recovery material, or unnecessary personal data.
- Browser clients must not write audit events directly.
- A server-side operation must derive actor identity from the validated session, not from a caller-supplied actor ID.
- No UPDATE or DELETE privileges/policies.
- Sensitive reads, exports, publication, role grants, permission changes, destructive actions, and approval decisions must be logged.
- Retention, export, and integrity-monitoring requirements must be approved before production activation.

## 4. Authorization model

For every administrative table:

- RLS enabled.
- No anonymous grants or policies.
- Authenticated access requires trusted `app_metadata.roles` to contain `owner` and the private owner-allowlist function to return true.
- A separate **RESTRICTIVE** policy requires `auth.jwt()->>'aal' = 'aal2'`.
- Resource and workflow predicates apply in addition to the role gate.
- UPDATE policies must define both `USING` and `WITH CHECK`.
- Avoid `SECURITY DEFINER` functions. If one is later proven necessary, isolate it in a non-exposed schema, set a fixed safe search path, explicitly revoke default PUBLIC execution, and add adversarial tests.
- Do not use `auth.role() = 'authenticated'`; use policy `TO authenticated`.
- Do not expose tables to `anon`. Public website reads will use a separate reviewed publication interface that returns only approved published snapshots.

### Role freshness and revocation

JWT role claims can remain stale until token refresh. Before enabling administrative operations:
- Define a short, documented access-token lifetime appropriate to the service.
- Revoke sessions when an administrator is removed or compromised.
- Revalidate identity and role at the server boundary for sensitive operations.
- Test role removal, session revocation, expired tokens, and stale AAL claims.
- Never assume deleting a user alone immediately invalidates all already-issued JWTs.

## 5. Storage and privacy boundaries

- Private bucket for draft media and operational attachments.
- Separate retention classes for CRM, HR, contracts, and CMS assets.
- No HR or CRM personal data in public schemas without explicit field-level justification.
- Do not enable public object URLs for private assets.
- Record file checksum and provenance. Use short-lived signed URLs only after server-side authorization.
- Define retention and deletion workflows before collecting customer or employee data.

## 6. Expansion boundaries

The following modules are intentionally not part of the first CMS migration:

- CRM: leads, contacts, organizations, opportunities, activities, consent, communication history, proposals and contracts.
- Projects: portfolio, WBS, tasks, dependencies, milestones, resources, time entries and risks.
- Procurement: suppliers, purchase requests, approvals, purchase orders, receiving and inventory.
- Management finance: budgets, cost centres, expense requests and approvals only.
- HR: minimum necessary people records, access restrictions, retention and approved policies.
- Reporting: role-scoped views with no RLS bypass.

Each module requires its own data dictionary, lifecycle model, RLS matrix, privacy assessment, migration, and positive/negative authorization tests. Do not build a single generic table for unrelated business entities.

## 7. Required test matrix before DDL approval

| Actor/session | CMS draft read | CMS draft write | Publish | Audit read |
|---|---:|---:|---:|---:|
| anon | deny | deny | deny | deny |
| authenticated user, no admin role | deny | deny | deny | deny |
| admin, AAL1 | deny | deny | deny | deny |
| admin, the owner authorization claim | allow by explicit permission | allow by explicit permission | separate publisher permission + workflow approval | explicit auditor/admin permission |
| owner, the owner authorization claim | allow | allow | allow subject to separation-of-duty rules | allow |
| revoked/expired session | deny | deny | deny | deny |
| admin with stale role claim after removal | deny at server boundary; DB token freshness risk must be measured | deny | deny | deny |

Tests must also cover:
- Cross-locale access and locale mismatch.
- Cross-item IDOR and resource-scope violations.
- Updating ownership/actor fields.
- Editing a published revision without creating a new revision.
- Self-approval and separation-of-duty violations.
- Anonymous Storage reads and guessed object paths.
- Audit UPDATE/DELETE attempts.
- Oversized payloads, malformed JSON, unsupported content types, and executable HTML/JS injection.
- Concurrent revision writes and duplicate revision numbers.

## 8. Migration and release gates

1. Reconcile all remote migration versions with repository files.
2. Reproduce the schema in an isolated Supabase branch or disposable test project.
3. Generate migration files with the Supabase CLI; do not hand-invent migration versions.
4. Apply migrations only to the isolated environment first.
5. Run SQL policy tests with anon, ordinary user, admin-AAL1, admin-the owner authorization claim, owner-the owner authorization claim, and revoked identities.
6. Run Supabase security/performance advisors.
7. Verify Storage policies, API grants, and no anonymous access.
8. Verify backup and restore, rollback, and incident response.
9. Obtain owner approval before any production DDL or Auth configuration change.

## 9. Current execution status

- Design document: completed in this branch.
- Initial CMS/CRM/ERP tables: 7 created in the existing website Supabase project.
- RLS: enabled and forced on all 7 tables.
- Audit storage: not created.
- Private storage bucket: not created.
- Auth owner account: not created yet.
- Paid resources: none created.

A Supabase development branch has a quoted compute charge of **US$0.01344 per hour** for this organization. It is not created until the owner explicitly approves that charge. Do not assume a zero-cost isolated database is available.


## Implemented initial schema

The first additive migration is 20261209120000_website_admin_core.sql. It creates admin_cms_pages, crm_leads, crm_contacts, crm_activities, erp_projects, erp_tasks, and erp_expenses. This is a practical initial schema and does not yet implement all revision, approval, procurement, inventory, HR, contract, audit and reporting entities in the target design.
