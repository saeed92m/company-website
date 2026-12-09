import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ADMIN_RESOURCES,
  authorizeAdminClaims,
  escapeLikePattern,
  hasAdminRole,
  isAllowedMethod,
  isAllowedOrigin,
  parseListQuery,
  validateRecord,
} from '../supabase/functions/admin-gateway/policy.js';

const ownerAal2 = {
  sub: 'owner-user-id',
  email: 'owner@example.com',
  app_metadata: { roles: ['owner'] },
  aal: 'aal2',
};

test('admin access requires a verified owner claim and AAL2', () => {
  assert.equal(authorizeAdminClaims(ownerAal2).allowed, true);
  assert.equal(authorizeAdminClaims({ ...ownerAal2, aal: 'aal1' }).reason, 'mfa_required');
  assert.equal(authorizeAdminClaims({ ...ownerAal2, app_metadata: { roles: ['admin'] } }).reason, 'owner_required');
  assert.equal(authorizeAdminClaims({ ...ownerAal2, email: '' }).reason, 'identity_required');
  assert.equal(authorizeAdminClaims(null).reason, 'identity_required');
});

test('resource registry is closed and excludes user-controlled table names', () => {
  assert.equal(ADMIN_RESOURCES.cms.table, 'admin_cms_pages');
  assert.equal(ADMIN_RESOURCES.expenses.table, 'erp_expenses');
  assert.equal(ADMIN_RESOURCES.audit.table, 'admin_audit_events');
  assert.equal(Object.hasOwn(ADMIN_RESOURCES, 'constructor'), false);
  assert.equal(Object.hasOwn(ADMIN_RESOURCES, '__proto__'), false);
});

test('list queries have bounded pagination and controlled search and sort fields', () => {
  assert.deepEqual(parseListQuery(new URLSearchParams('limit=50&offset=25&q=orbit&sort=created_at&direction=desc'), 'cms'), {
    limit: 50, offset: 25, search: 'orbit', sort: 'created_at', direction: 'desc', includeArchived: false, compact: false,
  });
  assert.throws(() => parseListQuery(new URLSearchParams('limit=1000'), 'cms') , /limit/);
  assert.throws(() => parseListQuery(new URLSearchParams('offset=-1'), 'cms'), /offset/);
  assert.throws(() => parseListQuery(new URLSearchParams('sort=select=1'), 'cms'), /sort/);
});

test('CMS records accept only known fields and supported locales and statuses', () => {
  assert.deepEqual(validateRecord('cms', {
    title: 'Orbit survey', locale: 'en', slug: 'orbit-survey', status: 'draft', body: 'Content',
  }, 'create').title, 'Orbit survey');
  assert.throws(() => validateRecord('cms', { title: 'Bad', locale: 'xx', slug: 'bad' }, 'create'), /locale/);
  assert.throws(() => validateRecord('cms', { title: 'Bad', locale: 'fa', slug: 'bad', is_owner: true }, 'create'), /field/);
});

test('expense records reject negative, non-finite, and unsupported data', () => {
  assert.equal(validateRecord('expenses', { description: 'Travel', amount: 250, currency: 'IRR' }, 'create').amount, 250);
  assert.throws(() => validateRecord('expenses', { description: 'Bad', amount: -1, currency: 'IRR' }, 'create'), /amount/);
  assert.throws(() => validateRecord('expenses', { description: 'Bad', amount: 'NaN', currency: 'IRR' }, 'create'), /amount/);
});

test('archive is the only removal operation; hard delete is never exposed', () => {
  for (const resource of Object.values(ADMIN_RESOURCES)) assert.equal(resource.allowDelete, false);
});

const origins = new Set(['https://saeed92m.github.io', 'http://localhost:4321']);
test('browser origins must match the explicit allowlist exactly', () => {
  assert.equal(isAllowedOrigin('https://saeed92m.github.io', origins), true);
  assert.equal(isAllowedOrigin('https://saeed92m.github.io.evil.test', origins), false);
  assert.equal(isAllowedOrigin('https://evil.test', origins), false);
  assert.equal(isAllowedOrigin(null, origins), true);
});

test('only read, create, update and archive HTTP methods are permitted', () => {
  assert.equal(isAllowedMethod('GET'), true);
  assert.equal(isAllowedMethod('POST'), true);
  assert.equal(isAllowedMethod('PATCH'), true);
  for (const method of ['DELETE', 'PUT', 'TRACE', 'OPTIONS', 'get']) assert.equal(isAllowedMethod(method), false);
});

test('role helper accepts only the server-managed owner role', () => {
  assert.equal(hasAdminRole({ roles: ['owner'] }), true);
  assert.equal(hasAdminRole({ roles: ['admin'] }), false);
  assert.equal(hasAdminRole({ roles: 'owner' }), false);
});

test('search pattern escapes SQL wildcard characters', () => {
  assert.equal(escapeLikePattern('100%_safe\\text'), '100\\%\\_safe\\\\text');
});

test('resource key guard rejects prototype properties and unknown keys', async () => {
  const { isAdminResourceKey } = await import('../supabase/functions/admin-gateway/policy.js');
  assert.equal(isAdminResourceKey('cms'), true);
  assert.equal(isAdminResourceKey('audit'), true);
  assert.equal(isAdminResourceKey('constructor'), false);
  assert.equal(isAdminResourceKey('__proto__'), false);
  assert.equal(isAdminResourceKey('unknown'), false);
});


test('relationship fields accept only UUIDs and reject arbitrary client input', () => {
  const validId = 'b3c1c8ab-63d7-4a8a-8e64-11ea8f4c4a1b';
  assert.equal(validateRecord('activities', { activity_type: 'call', subject: 'Project call', lead_id: validId }).lead_id, validId);
  assert.throws(() => validateRecord('activities', { activity_type: 'call', subject: 'Project call', lead_id: 'select * from crm_leads' }), /identifier/);
  assert.equal(validateRecord('tasks', { title: 'Prepare brief', project_id: validId }).project_id, validId);
});

test('date validators reject impossible dates and invalid timestamps', () => {
  assert.throws(() => validateRecord('leads', { full_name: 'Test', next_follow_up: '2026-02-31' }), /date/);
  assert.throws(() => validateRecord('activities', { activity_type: 'call', subject: 'Test', occurred_at: 'not-a-date' }), /date and time/);
});

test('compact related-record queries are explicitly selected and bounded', () => {
  assert.equal(parseListQuery(new URLSearchParams('compact=1&limit=100'), 'leads').compact, true);
  assert.equal(parseListQuery(new URLSearchParams('limit=100'), 'leads').compact, false);
  assert.equal(ADMIN_RESOURCES.leads.compactColumns, 'id,full_name,organization,status');
});

test('audit listing defaults to its actual occurred_at timestamp column', () => {
  assert.equal(parseListQuery(new URLSearchParams(), 'audit').sort, 'occurred_at');
  assert.equal(parseListQuery(new URLSearchParams('sort=action'), 'audit').sort, 'action');
  assert.throws(() => parseListQuery(new URLSearchParams('sort=created_at'), 'audit'), /sort field/);
});
