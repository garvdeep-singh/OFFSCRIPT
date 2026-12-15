-- ============================================================================
-- OFFSCRIPT — 0003 Database Triggers, Transactional RPCs & Capacity Guards
-- ============================================================================

-- Generic updated_at trigger
create or replace function public.touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger trg_colleges_updated before update on public.colleges
  for each row execute function public.touch_updated_at();
create trigger trg_profiles_updated before update on public.profiles
  for each row execute function public.touch_updated_at();
create trigger trg_user_preferences_updated before update on public.user_preferences
  for each row execute function public.touch_updated_at();
create trigger trg_connection_requests_updated before update on public.connection_requests
  for each row execute function public.touch_updated_at();
create trigger trg_conversations_updated before update on public.conversations
  for each row execute function public.touch_updated_at();
create trigger trg_study_sessions_updated before update on public.study_sessions
  for each row execute function public.touch_updated_at();
create trigger trg_session_participants_updated before update on public.session_participants
  for each row execute function public.touch_updated_at();
create trigger trg_user_reports_updated before update on public.user_reports
  for each row execute function public.touch_updated_at();

-- Enforce institutional email domain at signup trigger
create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  normalized_email text;
  domain_part text;
  matched_college_id uuid;
begin
  normalized_email := lower(trim(coalesce(new.email, '')));
  domain_part := split_part(normalized_email, '@', 2);

  select id into matched_college_id
  from public.colleges
  where lower(email_domain) = domain_part
    and is_active = true
  limit 1;

  if matched_college_id is null then
    raise exception 'Only verified institutional email addresses from an active campus (@nitj.ac.in) are permitted.';
  end if;

  insert into public.profiles (
    id,
    college_id,
    full_name,
    email_verified,
    onboarding_completed
  ) values (
    new.id,
    matched_college_id,
    coalesce(nullif(trim(new.raw_user_meta_data->>'full_name'), ''), 'NITJ Student'),
    new.email_confirmed_at is not null,
    false
  )
  on conflict (id) do nothing;

  insert into public.account_private (user_id, institutional_email)
  values (new.id, normalized_email)
  on conflict (user_id) do nothing;

  insert into public.user_preferences (user_id)
  values (new.id)
  on conflict (user_id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_auth_user();

-- Sync email verification status from auth.users
create or replace function public.sync_auth_user_verification()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.profiles
  set email_verified = (new.email_confirmed_at is not null)
  where id = new.id;
  return new;
end;
$$;

drop trigger if exists on_auth_user_updated on auth.users;
create trigger on_auth_user_updated
  after update of email_confirmed_at on auth.users
  for each row execute function public.sync_auth_user_verification();

-- Atomic Connection Request Acceptance -> Creates mutual connection + conversation + participants
create or replace function public.accept_connection_request(p_request_id uuid)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_req public.connection_requests%rowtype;
  v_user_a uuid;
  v_user_b uuid;
  v_connection_id uuid;
  v_conversation_id uuid;
begin
  select * into v_req
  from public.connection_requests
  where id = p_request_id
  for update;

  if not found then
    raise exception 'Connection request not found';
  end if;

  if v_req.receiver_id <> auth.uid() then
    raise exception 'Only the recipient can accept a connection request';
  end if;

  if v_req.status <> 'pending' then
    raise exception 'Request is no longer pending';
  end if;

  if public.is_blocked_between(v_req.sender_id, v_req.receiver_id) then
    raise exception 'Cannot connect with a blocked user';
  end if;

  update public.connection_requests
  set status = 'accepted', responded_at = now()
  where id = p_request_id;

  v_user_a := least(v_req.sender_id, v_req.receiver_id);
  v_user_b := greatest(v_req.sender_id, v_req.receiver_id);

  insert into public.connections (user_a_id, user_b_id, request_id)
  values (v_user_a, v_user_b, p_request_id)
  on conflict (user_a_id, user_b_id) do update set request_id = excluded.request_id
  returning id into v_connection_id;

  insert into public.conversations (connection_id)
  values (v_connection_id)
  on conflict (connection_id) do update set updated_at = now()
  returning id into v_conversation_id;

  insert into public.conversation_participants (conversation_id, user_id)
  values (v_conversation_id, v_user_a), (v_conversation_id, v_user_b)
  on conflict do nothing;

  insert into public.notifications (user_id, type, title, body, link_url, actor_id, entity_type, entity_id)
  values (
    v_req.sender_id,
    'connection_accepted',
    'Connection accepted',
    'Your connection request was accepted. You can now start a conversation.',
    '/messages/' || v_conversation_id::text,
    v_req.receiver_id,
    'conversation',
    v_conversation_id
  );

  return v_conversation_id;
end;
$$;

-- Atomic Study Session Join / Request with strict capacity enforcement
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

  if found and v_existing.status in ('confirmed', 'pending') then
    raise exception 'You have already joined or requested to join this session';
  end if;

  select count(*) into v_confirmed_count
  from public.session_participants
  where session_id = p_session_id and status = 'confirmed';

  if v_confirmed_count >= v_session.max_participants then
    raise exception 'This study session is already at full capacity';
  end if;

  v_next_status := case when v_session.approval_required then 'pending' else 'confirmed' end;

  if found then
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

-- Update conversation last_message_at and create notification on new message
create or replace function public.handle_new_message()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_recipient uuid;
begin
  update public.conversations
  set last_message_at = new.created_at
  where id = new.conversation_id;

  select user_id into v_recipient
  from public.conversation_participants
  where conversation_id = new.conversation_id
    and user_id <> new.sender_id
  limit 1;

  if v_recipient is not null then
    insert into public.notifications (user_id, type, title, body, link_url, actor_id, entity_type, entity_id)
    values (
      v_recipient,
      'new_message',
      'New message',
      left(new.body, 90),
      '/messages/' || new.conversation_id::text,
      new.sender_id,
      'conversation',
      new.conversation_id
    );
  end if;

  return new;
end;
$$;

drop trigger if exists on_message_inserted on public.messages;
create trigger on_message_inserted
  after insert on public.messages
  for each row execute function public.handle_new_message();

-- Enforce study session capacity & approval mode at the database trigger level
create or replace function public.enforce_session_participant_rules()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_session public.study_sessions%rowtype;
  v_confirmed_count integer;
begin
  select * into v_session
  from public.study_sessions
  where id = new.session_id
  for update;

  if not found then
    raise exception 'Study session not found';
  end if;

  if tg_op = 'INSERT' then
    if v_session.status <> 'upcoming' or v_session.starts_at <= now() then
      raise exception 'This study session is no longer open';
    end if;

    -- Host is automatically confirmed on session creation; non-hosts must respect approval_required
    if new.user_id <> v_session.host_id and v_session.approval_required and new.status = 'confirmed' then
      raise exception 'Host approval is required before confirming participation';
    end if;
  end if;

  if new.status = 'confirmed' and (tg_op = 'INSERT' or old.status <> 'confirmed') then
    select count(*) into v_confirmed_count
    from public.session_participants
    where session_id = new.session_id and status = 'confirmed';

    if v_confirmed_count >= v_session.max_participants then
      raise exception 'This study session is already at full capacity';
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_enforce_session_participant_rules on public.session_participants;
create trigger trg_enforce_session_participant_rules
  before insert or update on public.session_participants
  for each row execute function public.enforce_session_participant_rules();
