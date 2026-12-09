# Administrative Authentication — Implementation Status

- **Status:** Initial email/password login and owner-only database access implemented; first administrator account not yet provisioned.
- **Date:** 2026-12-09
- **Project:** Company-Website Supabase (jjypkzunhwtkxzeepgag)

## Owner login

- Sign-in email: the approved owner email.
- Sign-in method: email + password, as explicitly requested by the owner.
- The owner enters the password in the admin login page. The site does not store or log the password.
- A database trigger rejects registration for every other email and assigns the trusted owner role to the approved account.
- There is no general public account registration.
- The initial setup button is only for the single approved owner email. The Supabase Auth email-confirmation setting and delivery behavior remain unverified.
- TOTP is not required for this first usable version. It can be added later only as an approved enhancement.

## Architecture

1. The public website and admin UI are static Astro pages on GitHub Pages.
2. Supabase Auth validates the email/password and issues the session.
3. The browser uses only the public publishable key. It never receives a service-role key.
4. Database requests use the user's access token.
5. Every admin table has RLS enabled and forced. Policies require the private owner-allowlist check and the trusted app_metadata.roles owner claim.
6. Anonymous table access is revoked. Authenticated access is limited by RLS.
7. The Edge Function gateway remains source-only and is not required by the current UI data path.

## Implemented

- /admin/ static admin page with login and first-account setup UI.
- Session stored in tab-scoped sessionStorage; password is not stored.
- Email allowlist enforced in the UI and by a database trigger.
- Trigger assigns owner in trusted raw_app_meta_data.
- Seven database tables: CMS pages, CRM leads, contacts and activities, ERP projects, tasks and management expenses.
- RLS enabled and forced on all seven tables.
- CRUD UI for create, list and delete operations across these modules.
- SQL migration 20261209120000_website_admin_core.sql applied to the existing Supabase project.
- No new project, branch, paid service, or subscription was created.

## Not yet complete

- The owner Auth user does not yet exist. The live Auth user count was zero after schema deployment.
- Successful password login cannot be verified until the owner creates the initial account and sets their password.
- Auth email-confirmation, SMTP delivery, password reset and rate-limit settings remain unverified.
- The current admin UI is a functional first slice, not a complete CMS/CRM/ERP product.
- CMS revision history, preview/publish workflow, media management, CRM opportunities/quotes/contracts, ERP procurement/inventory/HR, audit log, backups and exports remain future implementation work.
- Edit operations, relational selectors and audit trail are not yet in the first UI slice.

## Validation

- The migration passed a transaction-wrapped SQL syntax check before application.
- Supabase confirmed migration 20261209083652 website_admin_core was recorded.
- Supabase inventory confirmed all seven tables exist and have RLS enabled.
- All seven tables contain zero rows; no business data was fabricated.
- No Auth user was created and no password was requested.
- No service-role key was added to the repository or browser code.

## Required owner action

Open the website admin route and use "ساخت حساب اولیه مدیر" with the approved email and a password that only the owner knows. If Supabase requires email confirmation, open the confirmation link and then sign in. If the confirmation email does not arrive, do not use an external paid SMTP service; the Auth email settings must be checked in the existing Supabase project.

## Security notes

- The owner email is stored only in the private database allowlist. Do not hardcode it in public client code. The password and session token are sensitive and must never enter source control.
- The database trigger blocks other email identities from being inserted through normal Auth signup.
- If the owner account is deleted or its email changes, the account bootstrap and authorization policy must be deliberately updated.
- Finance tables are for internal budget and expense control only, not statutory accounting, tax or payroll.
