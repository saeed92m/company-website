import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const page = await readFile(new URL('../src/pages/admin/index.astro', import.meta.url), 'utf8');

test('admin page routes data operations through the protected Edge Function', () => {
  assert.match(page, /\/functions\/v1\/admin-gateway/);
  assert.doesNotMatch(page, /\/rest\/v1\//);
});

test('admin sign-in does not expose public account creation', () => {
  assert.doesNotMatch(page, /auth\/v1\/signup/);
  assert.doesNotMatch(page, /ساخت حساب اولیه مدیر/);
});

test('admin sign-in supports TOTP enrollment and verification', () => {
  assert.match(page, /authRequest\('factors'/);
  assert.match(page, /factors\/\$\{encodeURIComponent\(state\.factorId\)\}\/verify/);
  assert.match(page, /claims\.aal !== 'aal2'/);
});

test('browser sessions are not persisted in web storage', () => {
  assert.doesNotMatch(page, /localStorage|sessionStorage/);
});

test('the admin page never exposes hard delete controls', () => {
  assert.match(page, /data-archive/);
  assert.doesNotMatch(page, /data-del|\.delete\(/);
});

test('administration page requests no indexing', () => {
  assert.match(page, /name="robots" content="noindex,nofollow"/);
});

test('admin page supports a backup TOTP factor and blocks removal of the last verified factor', () => {
  assert.match(page, /data-section="security"/);
  assert.match(page, /عامل پشتیبان/);
  assert.match(page, /verifiedFactors\.length <= 1/);
  assert.match(page, /factorMode === 'enroll'/);
});

test('archived records can be restored without hard deletion', () => {
  assert.match(page, /data-restore/);
  assert.match(page, /action:'restore'/);
});


test('CRM activity and ERP task and expense forms use explicit related-record selectors', () => {
  assert.match(page, /data-relation-resource=\"\$\{escapeHtml\(options\)\}\"/);
  assert.match(page, /\['lead_id','سرنخ مرتبط','relation'/);
  assert.match(page, /\['contact_id','مخاطب مرتبط','relation'/);
  assert.match(page, /\['project_id','پروژه مرتبط','relation'/);
  assert.match(page, /compact:1/);
});
