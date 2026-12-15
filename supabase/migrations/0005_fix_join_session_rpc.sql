-- ============================================================================
-- OFFSCRIPT — 0005 Fix PL/pgSQL FOUND variable overwrite in join_study_session
-- ============================================================================

create or replace function public.join_study_session(p_session_id uuid)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_session public.study_sessions%rowtype;
  v_confirmed_count integer;
  v_existing public.session_participants%rowtype;
  v_has_existing boolean;
  v_next_status text;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  select * into v_session
  from public.study_sessions
  where id = p_session_id
  for update;

  if not found then
    raise exception 'Study session not found';
  end if;

  if v_session.status <> 'upcoming' or v_session.starts_at <= now() then
    raise exception 'This study session is no longer open for joining';
  end if;

  if public.is_blocked_between(auth.uid(), v_session.host_id) then
    raise exception 'You cannot join this session';
  end if;

  select * into v_existing
  from public.session_participants
  where session_id = p_session_id and user_id = auth.uid();

  v_has_existing := found;

  if v_has_existing and v_existing.status in ('confirmed', 'pending') then
    raise exception 'You have already joined or requested to join this session';
  end if;

  select count(*) into v_confirmed_count
  from public.session_participants
  where session_id = p_session_id and status = 'confirmed';

  if v_confirmed_count >= v_session.max_participants then
    raise exception 'This study session is already at full capacity';
  end if;

  v_next_status := case when v_session.approval_required then 'pending' else 'confirmed' end;

  if v_has_existing then
    update public.session_participants
    set status = v_next_status, joined_at = now()
    where id = v_existing.id;
  else
    insert into public.session_participants (session_id, user_id, status)
    values (p_session_id, auth.uid(), v_next_status);
  end if;

  if v_next_status = 'pending' then
    insert into public.notifications (user_id, type, title, body, link_url, actor_id, entity_type, entity_id)
    values (
      v_session.host_id,
      'session_join_request',
      'New join request',
      'Someone requested to join "' || v_session.title || '".',
      '/study-sessions/' || v_session.id::text,
      auth.uid(),
      'study_session',
      v_session.id
    );
  end if;

  return v_next_status;
end;
$$;
