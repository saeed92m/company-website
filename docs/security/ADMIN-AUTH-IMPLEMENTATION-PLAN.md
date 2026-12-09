# Administrative Authentication — Security Implementation Plan

- **Status:** Source-controlled foundation; not production-ready.
- **Date:** 2026-12-09
- **Repository:** `saeed92m/company-website`
- **Supabase project:** `company-website` (`jjypkzunhwtkxzeepgag`)

## Approved identity and access model

- Initial sign-in uses verified email and password.
- Public registration is disabled.
- Administrator accounts are provisioned by an owner-controlled, verified and auditable process. Account identifiers are not stored in public source files.
- Privileged passwords must follow the approved password policy. Never request or commit passwords, MFA codes, recovery codes, or tokens.
- TOTP MFA is mandatory for every administrator.
- Role assignment is server-controlled. Never authorize from `user_metadata`.
- An `owner` role includes administrative capability. A normal `user` role does not.
- Username resolution is deferred.

## Security architecture

1. Astro/GitHub Pages remains a static public frontend.
2. Supabase Auth manages password authentication, sessions, email verification, and TOTP MFA.
3. Browser code may contain only the Supabase project URL and publishable key. No secret or service-role key may enter the browser bundle.
4. Protected operations use Supabase Edge Functions with platform JWT verification enabled.
5. Every administrative request validates the user with Supabase Auth, reads roles from trusted `app_metadata`, and requires AAL2 plus an explicit TOTP authentication method. The current JavaScript SDK reference confirms that `getAuthenticatorAssuranceLevel(jwt)` accepts a JWT parameter for Edge Functions without a stored session.
6. Every application table requires reviewed grants, RLS policies, and positive and negative authorization tests.
7. Administrative mutations require append-only audit events with actor, action, target, timestamp, and request correlation ID. Never log passwords, access tokens, MFA secrets, or recovery codes.

## Implemented in this branch

- Added a source-controlled `admin-gateway` Edge Function.
- The gateway accepts only GET requests (plus CORS preflight).
- It validates the bearer token with Supabase Auth.
- It checks `admin` or `owner` in trusted `app_metadata.roles`.
- It requires AAL2 and an explicit `totp` authentication method.
- It uses a publishable key, with the legacy anon key as a compatibility fallback. It does not read or use a service-role key.
- Platform JWT verification is enabled in the checked-in Supabase function configuration.
- The gateway returns only an authorization result. It returns no administrative data and performs no mutation.
- Pure authorization rules are isolated in a dependency-free module with Node regression tests.

## Not implemented — activation blockers

- Supabase Auth settings review: email verification, password policy, session lifetime, abuse protection, and recovery.
- Secure administrator invitations and role assignment.
- Frontend sign-in, TOTP enrollment/challenge, logout, password reset, and session-expiry UX.
- Account recovery procedure. Supabase Auth MFA currently supports multiple enrolled factors; do not promise built-in recovery codes. Define and test an owner-controlled recovery procedure before activation.
- Database schema, RLS policies, and audit-log persistence.
- Rate limiting and alerting for sensitive operations.
- Integration tests against real anonymous, user, admin-AAL1, admin-AAL2, and revoked-session identities.
- Deno runtime tests and end-to-end sign-in/MFA browser tests.
- Production deployment of the Edge Function.

## Release gates

Do not enable login or expose admin data until all applicable gates pass:
- Verify the intended administrator accounts through secure invitations.
- Verify TOTP enrollment before granting privileged roles.
- Prove anonymous users, ordinary users, AAL1 administrators, and revoked sessions cannot access protected operations.
- Inspect actual Auth settings and function runtime configuration.
- Pass CI, code scanning, dependency audit, browser tests, and Supabase security checks.
- Verify that no secret appears in Git, build output, browser network requests, or logs.
- Approve backup, restore, rollback, incident response, and account recovery procedures.

## Operational notes

The live Supabase inventory on 2026-12-09 found no public application tables, no Auth users, one recorded remote migration, no deployed Edge Functions, no custom RLS policies returned by the policy inventory, and one public `site_assets` bucket. Auth provider and account-security settings remain unverified.

The remote migration history is not yet reconciled with a canonical repository migration baseline. Do not execute DDL until the migration provenance, schema ownership, recovery plan, and RLS test strategy are documented.

No production database, Auth setting, account, role, or function was changed by this branch.
