import { fromSupabaseUrl, withSupabase } from 'npm:@supabase/server@1';
import {
  ADMIN_RESOURCES,
  authorizeAdminClaims,
  escapeLikePattern,
  isAllowedMethod,
  isAllowedOrigin,
  isAdminResourceKey,
  parseListQuery,
  validateRecord,
} from './policy.js';

const supabaseUrl = Deno.env.get('SUPABASE_URL');
if (!supabaseUrl) throw new Error('SUPABASE_URL is required.');

const allowedOrigins = new Set([
  'https://saeed92m.github.io',
  ...(Deno.env.get('ADMIN_ALLOWED_ORIGINS') ?? '').split(',').map((item) => item.trim()).filter(Boolean),
]);

function corsHeaders(origin: string | null): Headers {
  const headers = new Headers({
    'Vary': 'Origin',
    'Access-Control-Allow-Methods': 'GET, POST, PATCH, OPTIONS',
    'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
    'Access-Control-Max-Age': '600',
  });
  if (origin && isAllowedOrigin(origin, allowedOrigins)) headers.set('Access-Control-Allow-Origin', origin);
  return headers;
}

function json(body: Record<string, unknown>, status: number, headers: Headers): Response {
  const result = new Headers(headers);
  result.set('Content-Type', 'application/json; charset=utf-8');
  result.set('Cache-Control', 'no-store');
  result.set('X-Content-Type-Options', 'nosniff');
  return new Response(JSON.stringify(body), { status, headers: result });
}

function withHeaders(response: Response, headers: Headers): Response {
  const merged = new Headers(response.headers);
  for (const [key, value] of headers.entries()) merged.set(key, value);
  merged.set('Cache-Control', 'no-store');
  merged.set('X-Content-Type-Options', 'nosniff');
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers: merged });
}

function safeDatabaseMessage(code?: string): string {
  if (code === '42501' || code === 'PGRST301') return 'Access was denied by the database policy.';
  if (code === '23505') return 'A record with the same unique value already exists.';
  if (code === '23503') return 'The selected related record does not exist.';
  if (code === '23514' || code === '22P02') return 'One or more fields contain an invalid value.';
  return 'The database operation could not be completed.';
}

const authenticatedHandler = withSupabase(
  { auth: 'user', issuer: fromSupabaseUrl(supabaseUrl) },
  async (request, context) => {
    const authorization = authorizeAdminClaims(context.userClaims);
    if (!authorization.allowed) {
      const status = authorization.reason === 'mfa_required' ? 428 : 403;
      return json({ error: authorization.reason }, status, new Headers());
    }

    const requestId = crypto.randomUUID();
    const { data: withinLimit, error: rateError } = await context.supabase.rpc(
      'consume_website_admin_request_limit',
      { p_is_write: request.method !== 'GET' },
    );
    if (rateError) {
      console.error('admin_gateway_rate_limit_failed', { requestId, code: rateError.code });
      return json({ error: 'rate_limit_service_unavailable', requestId }, 503, new Headers());
    }
    if (withinLimit !== true) {
      return json({ error: 'rate_limit_exceeded', requestId }, 429, new Headers({ 'Retry-After': '60' }));
    }
    const url = new URL(request.url);
    const resourceKey = request.method === 'GET' ? url.searchParams.get('resource') : undefined;

    if (request.method === 'GET') {
      if (!isAdminResourceKey(resourceKey)) {
        return json({ error: 'resource_not_supported' }, 400, new Headers());
      }
      let params: ReturnType<typeof parseListQuery>;
      try {
        params = parseListQuery(url.searchParams, resourceKey);
      } catch (error) {
        return json({ error: 'invalid_query', message: (error as Error).message }, 400, new Headers());
      }

      const resource = ADMIN_RESOURCES[resourceKey];
      const columns = resourceKey === 'audit'
        ? 'id,actor_id,action,resource_table,record_id,occurred_at'
        : params.compact ? resource.compactColumns : '*';
      let query = context.supabase.from(resource.table).select(columns, { count: 'exact' });
      if (resourceKey !== 'audit' && !params.includeArchived) query = query.is('archived_at', null);
      if (params.search) query = query.ilike(resource.searchColumn, `%${escapeLikePattern(params.search)}%`);
      query = query.order(params.sort, { ascending: params.direction === 'asc' });
      query = query.range(params.offset, params.offset + params.limit - 1);

      const { data, error, count } = await query;
      if (error) {
        console.error('admin_gateway_read_failed', { requestId, resource: resource.table, code: error.code });
        return json({ error: 'database_read_failed', message: safeDatabaseMessage(error.code), requestId }, 400, new Headers());
      }
      return json({ data: data ?? [], count: count ?? 0, limit: params.limit, offset: params.offset, requestId }, 200, new Headers());
    }

    let payload: Record<string, unknown>;
    try {
      const raw = await request.text();
      if (new TextEncoder().encode(raw).byteLength > 262144) {
        return json({ error: 'request_too_large' }, 413, new Headers());
      }
      payload = JSON.parse(raw);
      if (!payload || typeof payload !== 'object' || Array.isArray(payload)) throw new Error('invalid_body');
    } catch {
      return json({ error: 'invalid_json' }, 400, new Headers());
    }

    const resourceKey = payload.resource;
    const action = payload.action;
    if (!isAdminResourceKey(resourceKey) || resourceKey === 'audit') {
      return json({ error: 'resource_not_supported' }, 400, new Headers());
    }
    const resource = ADMIN_RESOURCES[resourceKey];

    if (request.method === 'POST') {
      if (action !== 'create') return json({ error: 'operation_not_supported' }, 400, new Headers());
      let record;
      try {
        record = validateRecord(resourceKey, payload.record, 'create');
      } catch (error) {
        return json({ error: 'invalid_record', message: (error as Error).message }, 422, new Headers());
      }
      const { data, error } = await context.supabase.from(resource.table).insert(record).select('*').single();
      if (error) {
        console.error('admin_gateway_create_failed', { requestId, resource: resource.table, code: error.code });
        return json({ error: 'database_write_failed', message: safeDatabaseMessage(error.code), requestId }, 400, new Headers());
      }
      return json({ data, requestId }, 201, new Headers());
    }

    if (request.method === 'PATCH') {
      if (typeof payload.id !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(payload.id)) {
        return json({ error: 'invalid_record_id' }, 400, new Headers());
      }
      if (action === 'restore') {
        const { data, error } = await context.supabase.from(resource.table)
          .update({ archived_at: null })
          .eq('id', payload.id).not('archived_at', 'is', null).select('id,archived_at').maybeSingle();
        if (error) {
          console.error('admin_gateway_restore_failed', { requestId, resource: resource.table, code: error.code });
          return json({ error: 'database_write_failed', message: safeDatabaseMessage(error.code), requestId }, 400, new Headers());
        }
        if (!data) return json({ error: 'record_not_found_or_not_archived' }, 404, new Headers());
        return json({ data, requestId }, 200, new Headers());
      }
      if (action === 'archive') {
        const { data, error } = await context.supabase.from(resource.table)
          .update({ archived_at: new Date().toISOString() })
          .eq('id', payload.id).is('archived_at', null).select('id,archived_at').maybeSingle();
        if (error) {
          console.error('admin_gateway_archive_failed', { requestId, resource: resource.table, code: error.code });
          return json({ error: 'database_write_failed', message: safeDatabaseMessage(error.code), requestId }, 400, new Headers());
        }
        if (!data) return json({ error: 'record_not_found_or_already_archived' }, 404, new Headers());
        return json({ data, requestId }, 200, new Headers());
      }
      if (action !== 'update') return json({ error: 'operation_not_supported' }, 400, new Headers());
      let record;
      try {
        record = validateRecord(resourceKey, payload.record, 'update');
      } catch (error) {
        return json({ error: 'invalid_record', message: (error as Error).message }, 422, new Headers());
      }
      const { data, error } = await context.supabase.from(resource.table)
        .update(record).eq('id', payload.id).is('archived_at', null).select('*').maybeSingle();
      if (error) {
        console.error('admin_gateway_update_failed', { requestId, resource: resource.table, code: error.code });
        return json({ error: 'database_write_failed', message: safeDatabaseMessage(error.code), requestId }, 400, new Headers());
      }
      if (!data) return json({ error: 'record_not_found_or_archived' }, 404, new Headers());
      return json({ data, requestId }, 200, new Headers());
    }

    return json({ error: 'method_not_allowed' }, 405, new Headers());
  },
);

Deno.serve(async (request: Request) => {
  const origin = request.headers.get('Origin');
  const headers = corsHeaders(origin);

  if (request.method === 'OPTIONS') {
    if (!isAllowedOrigin(origin, allowedOrigins)) return json({ error: 'origin_not_allowed' }, 403, headers);
    return new Response(null, { status: 204, headers });
  }
  if (!isAllowedOrigin(origin, allowedOrigins)) return json({ error: 'origin_not_allowed' }, 403, headers);
  if (!isAllowedMethod(request.method)) return json({ error: 'method_not_allowed' }, 405, headers);

  try {
    return withHeaders(await authenticatedHandler(request), headers);
  } catch (error) {
    console.error('admin_gateway_unhandled_error', { name: error instanceof Error ? error.name : 'unknown' });
    return json({ error: 'admin_gateway_unavailable' }, 503, headers);
  }
});
