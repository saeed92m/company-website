import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const migration = await readFile(new URL('../supabase/migrations/20261209143000_admin_platform_hardening.sql', import.meta.url), 'utf8');
const gateway = await readFile(new URL('../supabase/functions/admin-gateway/index.ts', import.meta.url), 'utf8');

test('migration removes hard-delete and truncate grants from the browser role', () => {
  assert.match(migration, /REVOKE DELETE, TRUNCATE[\s\S]+FROM PUBLIC, anon, authenticated/i);
});

test('migration requires AAL2 with a restrictive database policy', () => {
  assert.match(migration, /AS RESTRICTIVE FOR ALL TO authenticated[\s\S]+auth\.jwt\(\)[\s\S]+aal2/i);
});

test('audit events contain metadata only and are not directly writable', () => {
  assert.match(migration, /CREATE TABLE IF NOT EXISTS public\.admin_audit_events/);
  assert.match(migration, /REVOKE ALL ON TABLE public\.admin_audit_events FROM PUBLIC, anon, authenticated/);
  assert.match(migration, /GRANT SELECT ON TABLE public\.admin_audit_events TO authenticated/);
  assert.match(migration, /Does not store record values or CRM personal data/);
});

test('gateway checks verified AAL2 claims and does not use a service-role key', () => {
  assert.match(gateway, /authorizeAdminClaims\(context\.userClaims\)/);
  assert.match(gateway, /auth: 'user'/);
  assert.doesNotMatch(gateway, /SUPABASE_SERVICE_ROLE_KEY|SUPABASE_SECRET_KEY/);
});

test('gateway has no arbitrary table selector or hard-delete route', () => {
  assert.match(gateway, /ADMIN_RESOURCES/);
  assert.doesNotMatch(gateway, /\.delete\(/);
  assert.match(gateway, /action === 'archive'/);
});

test('migration adds server-side owner and AAL2 rate limits', () => {
  assert.match(migration, /CREATE TABLE IF NOT EXISTS private\.admin_api_rate_limits/);
  assert.match(migration, /CREATE OR REPLACE FUNCTION public\.consume_website_admin_request_limit/);
  assert.match(migration, /private\.is_current_website_owner\(\)/);
  assert.match(migration, /auth\.jwt\(\) ->> 'aal'/);
});

test('migration adds indexes for the existing foreign-key query paths', () => {
  assert.match(migration, /crm_activities_contact_id_idx/);
  assert.match(migration, /crm_activities_lead_id_idx/);
  assert.match(migration, /erp_expenses_project_id_idx/);
});

test('gateway rate-limits all signed-in owner operations and supports restore', () => {
  assert.match(gateway, /consume_website_admin_request_limit/);
  assert.match(gateway, /action === 'restore'/);
  assert.match(gateway, /rate_limit_exceeded[\s\S]+429/);
});
