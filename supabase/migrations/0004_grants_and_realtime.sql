-- ============================================================================
-- OFFSCRIPT — 0004 Role Grants, Realtime Publication & Security Audit Helper
-- ============================================================================

-- 1. Schema & Table Grants (RLS still enforces row-level access on every table)
grant usage on schema public to anon, authenticated, service_role;

-- Public catalog tables readable by anon (for signup / marketing)
grant select on
  public.colleges,
  public.academic_branches,
  public.academic_years,
  public.session_types,
  public.interests
to anon;

-- Authenticated users get table-level privileges governed strictly by RLS
grant select, insert, update, delete on all tables in schema public to authenticated;
grant all on all tables in schema public to service_role;

grant usage, select on all sequences in schema public to anon, authenticated, service_role;
grant execute on all functions in schema public to authenticated, service_role;

-- 2. Add messages and notifications to supabase_realtime publication idempotently
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'messages'
    ) then
      alter publication supabase_realtime add table public.messages;
    end if;

    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'notifications'
    ) then
      alter publication supabase_realtime add table public.notifications;
    end if;
  end if;
end $$;

-- 3. Service-role-only security catalog audit function
create or replace function public.get_security_audit_report()
returns jsonb
language sql
stable
security definer
set search_path = public, storage
as $$
  select jsonb_build_object(
    'tables_rls', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'tablename', tablename,
        'rowsecurity', rowsecurity
      ) order by tablename), '[]'::jsonb)
      from pg_tables
      where schemaname = 'public'
    ),
    'realtime_tables', (
      select coalesce(jsonb_agg(tablename order by tablename), '[]'::jsonb)
      from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public'
    ),
    'storage_buckets', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'id', id,
        'name', name,
        'public', public,
        'file_size_limit', file_size_limit
      ) order by id), '[]'::jsonb)
      from storage.buckets
    )
  );
$$;

revoke all on function public.get_security_audit_report() from public, anon, authenticated;
grant execute on function public.get_security_audit_report() to service_role;
