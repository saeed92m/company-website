-- Website Admin hardening: append-only audit, MFA enforcement, archive instead of hard delete.
-- Source-only migration. Apply only after isolated database review and explicit release approval.
BEGIN;

ALTER TABLE public.admin_cms_pages ADD COLUMN IF NOT EXISTS archived_at timestamptz;
ALTER TABLE public.crm_leads ADD COLUMN IF NOT EXISTS archived_at timestamptz;
ALTER TABLE public.crm_contacts ADD COLUMN IF NOT EXISTS archived_at timestamptz;
ALTER TABLE public.crm_activities ADD COLUMN IF NOT EXISTS archived_at timestamptz;
ALTER TABLE public.erp_projects ADD COLUMN IF NOT EXISTS archived_at timestamptz;
ALTER TABLE public.erp_tasks ADD COLUMN IF NOT EXISTS archived_at timestamptz;
ALTER TABLE public.erp_expenses ADD COLUMN IF NOT EXISTS archived_at timestamptz;

CREATE INDEX IF NOT EXISTS admin_cms_pages_active_updated_idx ON public.admin_cms_pages (updated_at DESC) WHERE archived_at IS NULL;
CREATE INDEX IF NOT EXISTS crm_leads_active_updated_idx ON public.crm_leads (updated_at DESC) WHERE archived_at IS NULL;
CREATE INDEX IF NOT EXISTS crm_contacts_active_updated_idx ON public.crm_contacts (updated_at DESC) WHERE archived_at IS NULL;
CREATE INDEX IF NOT EXISTS crm_activities_active_occurred_idx ON public.crm_activities (occurred_at DESC) WHERE archived_at IS NULL;
CREATE INDEX IF NOT EXISTS erp_projects_active_updated_idx ON public.erp_projects (updated_at DESC) WHERE archived_at IS NULL;
CREATE INDEX IF NOT EXISTS erp_tasks_active_due_idx ON public.erp_tasks (due_date, created_at DESC) WHERE archived_at IS NULL;
CREATE INDEX IF NOT EXISTS erp_expenses_active_date_idx ON public.erp_expenses (expense_date DESC) WHERE archived_at IS NULL;
CREATE INDEX IF NOT EXISTS crm_activities_contact_id_idx ON public.crm_activities (contact_id);
CREATE INDEX IF NOT EXISTS crm_activities_lead_id_idx ON public.crm_activities (lead_id);
CREATE INDEX IF NOT EXISTS erp_expenses_project_id_idx ON public.erp_expenses (project_id);

-- RLS does not protect TRUNCATE or DELETE grants. Hard deletion is removed from the admin role.
REVOKE DELETE, TRUNCATE ON TABLE
  public.admin_cms_pages,
  public.crm_leads,
  public.crm_contacts,
  public.crm_activities,
  public.erp_projects,
  public.erp_tasks,
  public.erp_expenses
FROM PUBLIC, anon, authenticated;

-- Only the owning administrator can use operational data after a verified TOTP factor.
DO $migration$
DECLARE
  table_name text;
BEGIN
  FOREACH table_name IN ARRAY ARRAY[
    'admin_cms_pages', 'crm_leads', 'crm_contacts', 'crm_activities',
    'erp_projects', 'erp_tasks', 'erp_expenses'
  ] LOOP
    EXECUTE format('DROP POLICY IF EXISTS owner_requires_aal2 ON public.%I', table_name);
    EXECUTE format(
      'CREATE POLICY owner_requires_aal2 ON public.%I AS RESTRICTIVE FOR ALL TO authenticated USING ((select auth.jwt() ->> ''aal'') = ''aal2'') WITH CHECK ((select auth.jwt() ->> ''aal'') = ''aal2'')',
      table_name
    );
  END LOOP;
END;
$migration$;

-- Private allowlist rows are not exposed by the Data API. Enable RLS as a second barrier;
-- the SECURITY DEFINER owner-check function remains the only application read path.
ALTER TABLE private.website_admin_allowlist ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public.admin_audit_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id uuid,
  action text NOT NULL CHECK (action IN ('INSERT', 'UPDATE', 'DELETE', 'ARCHIVE', 'RESTORE')),
  resource_table text NOT NULL CHECK (resource_table IN (
    'admin_cms_pages', 'crm_leads', 'crm_contacts', 'crm_activities',
    'erp_projects', 'erp_tasks', 'erp_expenses'
  )),
  record_id uuid NOT NULL,
  occurred_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.admin_audit_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_audit_events FORCE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.admin_audit_events FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.admin_audit_events TO authenticated;

DROP POLICY IF EXISTS owner_audit_read ON public.admin_audit_events;
CREATE POLICY owner_audit_read ON public.admin_audit_events
  FOR SELECT TO authenticated
  USING (
    private.is_current_website_owner()
    AND (select auth.jwt() ->> 'aal') = 'aal2'
  );

CREATE INDEX IF NOT EXISTS admin_audit_events_occurred_idx ON public.admin_audit_events (occurred_at DESC);
CREATE INDEX IF NOT EXISTS admin_audit_events_actor_idx ON public.admin_audit_events (actor_id, occurred_at DESC);

CREATE OR REPLACE FUNCTION public.capture_admin_audit_event()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, auth
AS $function$
DECLARE
  event_action text := TG_OP;
  event_record_id uuid;
BEGIN
  IF TG_OP = 'DELETE' THEN
    event_record_id := OLD.id;
  ELSE
    event_record_id := NEW.id;
    IF TG_OP = 'UPDATE' AND OLD.archived_at IS NULL AND NEW.archived_at IS NOT NULL THEN
      event_action := 'ARCHIVE';
    ELSIF TG_OP = 'UPDATE' AND OLD.archived_at IS NOT NULL AND NEW.archived_at IS NULL THEN
      event_action := 'RESTORE';
    END IF;
  END IF;

  INSERT INTO public.admin_audit_events (actor_id, action, resource_table, record_id)
  VALUES (auth.uid(), event_action, TG_TABLE_NAME, event_record_id);

  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END;
$function$;
REVOKE ALL ON FUNCTION public.capture_admin_audit_event() FROM PUBLIC, anon, authenticated;

DO $migration$
DECLARE
  table_name text;
BEGIN
  FOREACH table_name IN ARRAY ARRAY[
    'admin_cms_pages', 'crm_leads', 'crm_contacts', 'crm_activities',
    'erp_projects', 'erp_tasks', 'erp_expenses'
  ] LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS append_admin_audit_event ON public.%I', table_name);
    EXECUTE format(
      'CREATE TRIGGER append_admin_audit_event AFTER INSERT OR UPDATE OR DELETE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.capture_admin_audit_event()',
      table_name
    );
  END LOOP;
END;
$migration$;

COMMENT ON TABLE public.admin_audit_events IS 'Append-only administrative event metadata. Does not store record values or CRM personal data.';
COMMENT ON FUNCTION public.capture_admin_audit_event() IS 'Writes minimal audit metadata for operational table changes.';

-- Persistent per-owner request limits. This avoids per-isolate in-memory counters.
CREATE TABLE IF NOT EXISTS private.admin_api_rate_limits (
  actor_id uuid NOT NULL,
  window_start timestamptz NOT NULL,
  request_kind text NOT NULL CHECK (request_kind IN ('read', 'write')),
  request_count integer NOT NULL CHECK (request_count BETWEEN 1 AND 1000),
  PRIMARY KEY (actor_id, window_start, request_kind)
);
ALTER TABLE private.admin_api_rate_limits ENABLE ROW LEVEL SECURITY;
ALTER TABLE private.admin_api_rate_limits FORCE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE private.admin_api_rate_limits FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.consume_website_admin_request_limit(p_is_write boolean)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, private, auth
AS $function$
DECLARE
  v_actor uuid := auth.uid();
  v_window timestamptz := date_trunc('minute', statement_timestamp() AT TIME ZONE 'UTC') AT TIME ZONE 'UTC';
  v_kind text;
  v_limit integer;
  v_count integer;
BEGIN
  IF v_actor IS NULL OR p_is_write IS NULL THEN
    RETURN false;
  END IF;
  IF NOT private.is_current_website_owner()
     OR coalesce(auth.jwt() ->> 'aal', 'aal1') <> 'aal2' THEN
    RETURN false;
  END IF;

  v_kind := CASE WHEN p_is_write THEN 'write' ELSE 'read' END;
  v_limit := CASE WHEN p_is_write THEN 40 ELSE 120 END;

  INSERT INTO private.admin_api_rate_limits AS current_limit
    (actor_id, window_start, request_kind, request_count)
  VALUES (v_actor, v_window, v_kind, 1)
  ON CONFLICT (actor_id, window_start, request_kind)
  DO UPDATE SET request_count = current_limit.request_count + 1
  WHERE current_limit.request_count < v_limit
  RETURNING request_count INTO v_count;

  DELETE FROM private.admin_api_rate_limits
  WHERE window_start < v_window - interval '10 minutes';

  RETURN v_count IS NOT NULL AND v_count <= v_limit;
END;
$function$;
REVOKE ALL ON FUNCTION public.consume_website_admin_request_limit(boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.consume_website_admin_request_limit(boolean) TO authenticated;
COMMENT ON FUNCTION public.consume_website_admin_request_limit(boolean) IS 'Enforces persistent per-owner read/write API limits. Only verified Owner sessions at AAL2 can consume quota.';

COMMIT;
