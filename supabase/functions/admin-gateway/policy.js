const statuses = Object.freeze({
  cms: new Set(['draft', 'published', 'archived']),
  leads: new Set(['new', 'contacted', 'qualified', 'proposal', 'won', 'lost']),
  activities: new Set(['call', 'email', 'meeting', 'note', 'task']),
  projects: new Set(['planned', 'active', 'on_hold', 'completed', 'cancelled']),
  tasks: new Set(['todo', 'in_progress', 'blocked', 'done', 'cancelled']),
  expenses: new Set(['submitted', 'approved', 'rejected', 'paid']),
});

const domains = new Set([
  'Astronomy', 'Aerospace', 'Remote Sensing', 'Energy',
  'Artificial Intelligence', 'Motorsport',
  'Microbiology & Biotechnology', 'Sports Science & Human Performance', 'General',
]);

function text(max = 5000, required = false) {
  return (value, field) => {
    if (typeof value !== 'string') throw new Error(`${field} must be text.`);
    const normalized = value.trim();
    if (required && !normalized) throw new Error(`${field} is required.`);
    if (normalized.length > max) throw new Error(`${field} is too long.`);
    return normalized;
  };
}

function optionalDate(value, field) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new Error(`${field} must be a valid YYYY-MM-DD date.`);
  const parsed = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(parsed.valueOf()) || parsed.toISOString().slice(0, 10) !== value) throw new Error(`${field} must be a valid YYYY-MM-DD date.`);
  return value;
}

function uuid(value, field) {
  if (typeof value !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value)) throw new Error(`${field} must be a valid identifier.`);
  return value;
}

function optionalTimestamp(value, field) {
  if (typeof value !== 'string' || Number.isNaN(Date.parse(value))) {
    throw new Error(`${field} must be a valid date and time.`);
  }
  return new Date(value).toISOString();
}

function enumValue(options, max = 100) {
  return (value, field) => {
    if (typeof value !== 'string' || !options.has(value) || value.length > max) {
      throw new Error(`${field} has an unsupported value.`);
    }
    return value;
  };
}

function email(value, field) {
  const normalized = text(254)(value, field).toLowerCase();
  if (normalized && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized)) throw new Error(`${field} must be a valid email address.`);
  return normalized;
}

function amount(value, field) {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || value > 1_000_000_000_000_000) {
    throw new Error(`${field} must be a finite non-negative number.`);
  }
  return value;
}

const define = (table, searchColumn, fields, required, sortable, compactColumns = 'id') => Object.freeze({
  table,
  searchColumn,
  compactColumns,
  fields: Object.freeze(fields),
  required: Object.freeze(required),
  sortable: Object.freeze(sortable),
  allowDelete: false,
});

export const ADMIN_RESOURCES = Object.freeze(Object.assign(Object.create(null), {
  cms: define('admin_cms_pages', 'title', {
    title: text(240, true), locale: enumValue(new Set(['fa', 'en', 'ar', 'ru', 'de', 'zh', 'fr', 'es'])),
    slug: text(180, true), status: enumValue(statuses.cms), seo_title: text(240),
    seo_description: text(500), body: text(100000),
  }, ['title', 'locale', 'slug'], ['created_at', 'updated_at', 'title', 'status', 'locale']),
  leads: define('crm_leads', 'full_name', {
    full_name: text(240, true), email, phone: text(40), organization: text(240),
    source: text(80), status: enumValue(statuses.leads), next_follow_up: optionalDate, notes: text(10000),
  }, ['full_name'], ['created_at', 'updated_at', 'full_name', 'status', 'next_follow_up'], 'id,full_name,organization,status'),
  contacts: define('crm_contacts', 'full_name', {
    full_name: text(240, true), email, phone: text(40), organization: text(240),
    position: text(160), notes: text(10000),
  }, ['full_name'], ['created_at', 'updated_at', 'full_name', 'organization'], 'id,full_name,organization,position'),
  activities: define('crm_activities', 'subject', {
    lead_id: uuid, contact_id: uuid,
    activity_type: enumValue(statuses.activities), subject: text(240, true),
    details: text(10000), occurred_at: optionalTimestamp,
  }, ['activity_type', 'subject'], ['created_at', 'occurred_at', 'subject', 'activity_type']),
  projects: define('erp_projects', 'name', {
    code: text(80), name: text(240, true), domain: enumValue(domains, 100),
    status: enumValue(statuses.projects), description: text(20000),
    start_date: optionalDate, target_date: optionalDate,
    budget: amount, currency: (v, f) => {
      const value = text(3, true)(v, f).toUpperCase();
      if (!/^[A-Z]{3}$/.test(value)) throw new Error(`${f} must be a three-letter currency code.`);
      return value;
    },
  }, ['name'], ['created_at', 'updated_at', 'name', 'status', 'target_date'], 'id,name,code,status'),
  tasks: define('erp_tasks', 'title', {
    project_id: uuid, title: text(240, true), description: text(20000),
    status: enumValue(statuses.tasks), priority: enumValue(new Set(['low', 'normal', 'high', 'urgent'])),
    due_date: optionalDate,
  }, ['title'], ['created_at', 'updated_at', 'title', 'status', 'priority', 'due_date']),
  expenses: define('erp_expenses', 'description', {
    project_id: uuid, description: text(500, true), amount,
    currency: (v, f) => {
      const value = text(3, true)(v, f).toUpperCase();
      if (!/^[A-Z]{3}$/.test(value)) throw new Error(`${f} must be a three-letter currency code.`);
      return value;
    }, expense_date: optionalDate,
    status: enumValue(statuses.expenses), notes: text(10000),
  }, ['description', 'amount'], ['created_at', 'updated_at', 'description', 'amount', 'expense_date', 'status']),
  audit: define('admin_audit_events', 'resource_table', {}, [], ['occurred_at', 'action', 'resource_table']),
}));

export function isAdminResourceKey(value) {
  return typeof value === 'string' && Object.hasOwn(ADMIN_RESOURCES, value);
}

export function authorizeAdminClaims(claims) {
  if (!claims || typeof claims !== 'object' || Array.isArray(claims) ||
      typeof claims.sub !== 'string' || !claims.sub ||
      typeof claims.email !== 'string' || !claims.email.trim()) {
    return { allowed: false, reason: 'identity_required' };
  }
  const roles = claims.app_metadata?.roles;
  if (!Array.isArray(roles) || !roles.includes('owner')) {
    return { allowed: false, reason: 'owner_required' };
  }
  if (claims.aal !== 'aal2') return { allowed: false, reason: 'mfa_required' };
  return { allowed: true, reason: null };
}

export function parseListQuery(params, resourceKey) {
  const resource = ADMIN_RESOURCES[resourceKey];
  if (!resource) throw new Error('resource is not supported.');
  const limitRaw = params.get('limit') ?? '25';
  const offsetRaw = params.get('offset') ?? '0';
  const limit = Number(limitRaw);
  const offset = Number(offsetRaw);
  if (!/^\d+$/.test(limitRaw) || !Number.isInteger(limit) || limit < 1 || limit > 100) throw new Error('limit must be between 1 and 100.');
  if (!/^\d+$/.test(offsetRaw) || !Number.isSafeInteger(offset) || offset < 0 || offset > 100000) throw new Error('offset must be between 0 and 100000.');
  const search = (params.get('q') ?? '').trim();
  if (search.length > 120) throw new Error('search query is too long.');
  const defaultSort = resourceKey === 'audit' ? 'occurred_at' : 'created_at';
  const sort = params.get('sort') ?? defaultSort;
  if (!resource.sortable.includes(sort)) throw new Error('sort field is not supported.');
  const direction = params.get('direction') ?? 'desc';
  if (!['asc', 'desc'].includes(direction)) throw new Error('sort direction is not supported.');
  return { limit, offset, search, sort, direction, includeArchived: params.get('archived') === '1', compact: params.get('compact') === '1' };
}

export function validateRecord(resourceKey, input, mode = 'create') {
  const resource = ADMIN_RESOURCES[resourceKey];
  if (!resource || resourceKey === 'audit') throw new Error('resource is not writable.');
  if (!input || typeof input !== 'object' || Array.isArray(input) || Object.getPrototypeOf(input) !== Object.prototype) {
    throw new Error('record must be an object.');
  }
  if (!['create', 'update'].includes(mode)) throw new Error('operation is not supported.');
  const keys = Object.keys(input);
  if (keys.length === 0) throw new Error('record must contain at least one field.');
  const output = Object.create(null);
  for (const key of keys) {
    if (!Object.hasOwn(resource.fields, key)) throw new Error(`field ${key} is not allowed.`);
    if (input[key] === null && !['status'].includes(key)) throw new Error(`field ${key} cannot be null.`);
    output[key] = resource.fields[key](input[key], key);
  }
  if (mode === 'create') {
    for (const key of resource.required) if (!Object.hasOwn(output, key)) throw new Error(`${key} is required.`);
  }
  return output;
}

export function escapeLikePattern(value) {
  return value.replace(/[\\%_]/g, (match) => `\\${match}`);
}

export function isAllowedOrigin(origin, allowedOrigins) {
  if (origin === null) return true;
  return typeof origin === 'string' && allowedOrigins instanceof Set && allowedOrigins.has(origin);
}

export function isAllowedMethod(method) {
  return ['GET', 'POST', 'PATCH'].includes(method);
}

export function hasAdminRole(appMetadata) {
  if (!appMetadata || typeof appMetadata !== 'object' || Array.isArray(appMetadata)) return false;
  return Array.isArray(appMetadata.roles) && appMetadata.roles.includes('owner');
}
