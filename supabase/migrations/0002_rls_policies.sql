-- ============================================================================
-- OFFSCRIPT — 0002 Row Level Security (RLS) Policies & Storage Rules
-- ============================================================================

-- Helper security functions (SECURITY DEFINER with locked search_path)
create or replace function public.is_admin(uid uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.admin_roles where user_id = uid
  );
$$;

create or replace function public.is_blocked_between(user_1 uuid, user_2 uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.user_blocks
    where (blocker_id = user_1 and blocked_id = user_2)
       or (blocker_id = user_2 and blocked_id = user_1)
  );
$$;

create or replace function public.are_connected(user_1 uuid, user_2 uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.connections
    where (user_a_id = least(user_1, user_2) and user_b_id = greatest(user_1, user_2))
  );
$$;

create or replace function public.is_conversation_member(conv_id uuid, uid uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.conversation_participants cp
    join public.conversations c on c.id = cp.conversation_id
    join public.connections conn on conn.id = c.connection_id
    where cp.conversation_id = conv_id
      and cp.user_id = uid
      and not public.is_blocked_between(conn.user_a_id, conn.user_b_id)
  );
$$;

-- Enable RLS across all tables
alter table public.colleges enable row level security;
alter table public.academic_branches enable row level security;
alter table public.academic_years enable row level security;
alter table public.campus_locations enable row level security;
alter table public.session_types enable row level security;
alter table public.profiles enable row level security;
alter table public.account_private enable row level security;
alter table public.user_preferences enable row level security;
alter table public.interests enable row level security;
alter table public.profile_interests enable row level security;
alter table public.profile_skips enable row level security;
alter table public.connection_requests enable row level security;
alter table public.connections enable row level security;
alter table public.conversations enable row level security;
alter table public.conversation_participants enable row level security;
alter table public.messages enable row level security;
alter table public.study_sessions enable row level security;
alter table public.session_participants enable row level security;
alter table public.notifications enable row level security;
alter table public.user_blocks enable row level security;
alter table public.user_reports enable row level security;
alter table public.admin_roles enable row level security;
alter table public.moderation_actions enable row level security;
alter table public.platform_announcements enable row level security;

-- ----------------------------------------------------------------------------
-- Public / Configurable Metadata Tables
-- ----------------------------------------------------------------------------
create policy "Anyone can read active colleges" on public.colleges
  for select using (is_active = true or public.is_admin(auth.uid()));

create policy "Admins manage colleges" on public.colleges
  for all using (public.is_admin(auth.uid())) with check (public.is_admin(auth.uid()));

create policy "Anyone can read active branches" on public.academic_branches
  for select using (is_active = true or public.is_admin(auth.uid()));

create policy "Admins manage branches" on public.academic_branches
  for all using (public.is_admin(auth.uid())) with check (public.is_admin(auth.uid()));

create policy "Anyone can read active academic years" on public.academic_years
  for select using (is_active = true or public.is_admin(auth.uid()));

create policy "Admins manage academic years" on public.academic_years
  for all using (public.is_admin(auth.uid())) with check (public.is_admin(auth.uid()));

create policy "Authenticated users read active campus locations" on public.campus_locations
  for select using (
    (is_active = true and auth.uid() is not null) or public.is_admin(auth.uid())
  );

create policy "Admins manage campus locations" on public.campus_locations
  for all using (public.is_admin(auth.uid())) with check (public.is_admin(auth.uid()));

create policy "Anyone can read active session types" on public.session_types
  for select using (is_active = true or public.is_admin(auth.uid()));

create policy "Admins manage session types" on public.session_types
  for all using (public.is_admin(auth.uid())) with check (public.is_admin(auth.uid()));

create policy "Anyone can read active interests" on public.interests
  for select using (is_active = true or public.is_admin(auth.uid()));

create policy "Admins manage interests" on public.interests
  for all using (public.is_admin(auth.uid())) with check (public.is_admin(auth.uid()));

create policy "Authenticated users read active announcements" on public.platform_announcements
  for select using ((is_active = true and auth.uid() is not null) or public.is_admin(auth.uid()));

create policy "Admins manage announcements" on public.platform_announcements
  for all using (public.is_admin(auth.uid())) with check (public.is_admin(auth.uid()));

-- ----------------------------------------------------------------------------
-- Profiles & Private Account Info
-- ----------------------------------------------------------------------------
create policy "Users view non-blocked active profiles or own profile or admin" on public.profiles
  for select using (
    auth.uid() = id
    or public.is_admin(auth.uid())
    or (
      auth.uid() is not null
      and account_status = 'active'
      and onboarding_completed = true
      and not public.is_blocked_between(auth.uid(), id)
    )
  );

create policy "Users insert own profile" on public.profiles
  for insert with check (auth.uid() = id);

create policy "Users update own profile without escalating status" on public.profiles
  for update using (
    auth.uid() = id
    and account_status in ('active', 'deactivated')
  )
  with check (
    auth.uid() = id
    and account_status in ('active', 'deactivated', 'deletion_requested')
  );

create policy "Admins update profile moderation status" on public.profiles
  for update using (public.is_admin(auth.uid()))
  with check (public.is_admin(auth.uid()));

create policy "Only self or admin reads private account email" on public.account_private
  for select using (auth.uid() = user_id or public.is_admin(auth.uid()));

create policy "Users manage own private account record" on public.account_private
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- ----------------------------------------------------------------------------
-- User Preferences & Profile Interests
-- ----------------------------------------------------------------------------
create policy "Users read own preferences or discoverable preferences of non-blocked peers" on public.user_preferences
  for select using (
    auth.uid() = user_id
    or public.is_admin(auth.uid())
    or (auth.uid() is not null and not public.is_blocked_between(auth.uid(), user_id))
  );

create policy "Users manage own preferences" on public.user_preferences
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "Authenticated users read profile interests of non-blocked profiles" on public.profile_interests
  for select using (
    auth.uid() is not null and not public.is_blocked_between(auth.uid(), profile_id)
  );

create policy "Users manage own profile interests" on public.profile_interests
  for all using (auth.uid() = profile_id) with check (auth.uid() = profile_id);

create policy "Users manage own profile skips" on public.profile_skips
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- ----------------------------------------------------------------------------
-- Connection Requests & Mutual Connections
-- ----------------------------------------------------------------------------
create policy "Users read requests involving them" on public.connection_requests
  for select using (auth.uid() = sender_id or auth.uid() = receiver_id);

create policy "Users create outgoing connection requests when not blocked" on public.connection_requests
  for insert with check (
    auth.uid() = sender_id
    and sender_id <> receiver_id
    and status = 'pending'
    and not public.is_blocked_between(sender_id, receiver_id)
  );

create policy "Sender cancels or receiver accepts/declines pending request" on public.connection_requests
  for update using (
    (auth.uid() = sender_id and status = 'pending')
    or (auth.uid() = receiver_id and status = 'pending')
  )
  with check (
    (auth.uid() = sender_id and status = 'cancelled')
    or (auth.uid() = receiver_id and status in ('accepted', 'declined'))
  );

create policy "Users read their own connections" on public.connections
  for select using (auth.uid() = user_a_id or auth.uid() = user_b_id);

create policy "Users can remove their own connections" on public.connections
  for delete using (auth.uid() = user_a_id or auth.uid() = user_b_id);

-- ----------------------------------------------------------------------------
-- Conversations & Private Messages (STRICT: No unrestricted admin read!)
-- ----------------------------------------------------------------------------
create policy "Participants read their conversations" on public.conversations
  for select using (public.is_conversation_member(id, auth.uid()));

create policy "Participants read conversation membership" on public.conversation_participants
  for select using (public.is_conversation_member(conversation_id, auth.uid()));

create policy "Participants update own read receipt" on public.conversation_participants
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "Participants read messages in their connected, unblocked conversations" on public.messages
  for select using (public.is_conversation_member(conversation_id, auth.uid()));

create policy "Participants send messages in their connected, unblocked conversations" on public.messages
  for insert with check (
    auth.uid() = sender_id
    and public.is_conversation_member(conversation_id, auth.uid())
  );

-- ----------------------------------------------------------------------------
-- Study Sessions & Participants
-- ----------------------------------------------------------------------------
create policy "Authenticated users read non-blocked study sessions" on public.study_sessions
  for select using (
    (auth.uid() is not null and not public.is_blocked_between(auth.uid(), host_id))
    or public.is_admin(auth.uid())
  );

create policy "Authenticated active users create own study sessions" on public.study_sessions
  for insert with check (
    auth.uid() = host_id
    and starts_at > now()
  );

create policy "Host updates own study sessions" on public.study_sessions
  for update using (auth.uid() = host_id or public.is_admin(auth.uid()))
  with check (auth.uid() = host_id or public.is_admin(auth.uid()));

create policy "Authenticated users view session participants when non-blocked" on public.session_participants
  for select using (
    auth.uid() = user_id
    or exists (
      select 1 from public.study_sessions s
      where s.id = session_id and (s.host_id = auth.uid() or not public.is_blocked_between(auth.uid(), s.host_id))
    )
    or public.is_admin(auth.uid())
  );

create policy "Users request or join sessions" on public.session_participants
  for insert with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.study_sessions s
      where s.id = session_id
        and s.status = 'upcoming'
        and s.starts_at > now()
        and not public.is_blocked_between(auth.uid(), s.host_id)
    )
  );

create policy "Participants leave or host approves/removes" on public.session_participants
  for update using (
    auth.uid() = user_id
    or exists (
      select 1 from public.study_sessions s where s.id = session_id and s.host_id = auth.uid()
    )
  );

-- ----------------------------------------------------------------------------
-- Notifications
-- ----------------------------------------------------------------------------
create policy "Users read own notifications" on public.notifications
  for select using (auth.uid() = user_id);

create policy "Users mark own notifications read" on public.notifications
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- ----------------------------------------------------------------------------
-- Safety: Blocks, Reports, Admin Roles & Moderation Audit Trail
-- ----------------------------------------------------------------------------
create policy "Users manage own blocks" on public.user_blocks
  for all using (auth.uid() = blocker_id) with check (auth.uid() = blocker_id);

create policy "Users create reports and view own submitted reports" on public.user_reports
  for select using (auth.uid() = reporter_id or public.is_admin(auth.uid()));

create policy "Users insert reports" on public.user_reports
  for insert with check (auth.uid() = reporter_id and reporter_id <> reported_user_id);

create policy "Admins update reports" on public.user_reports
  for update using (public.is_admin(auth.uid())) with check (public.is_admin(auth.uid()));

-- Users CANNOT grant themselves admin roles; only super_admin or SQL console manages admin_roles
create policy "Admins view admin roles" on public.admin_roles
  for select using (auth.uid() = user_id or public.is_admin(auth.uid()));

create policy "Admins read and insert moderation actions" on public.moderation_actions
  for select using (public.is_admin(auth.uid()));

create policy "Admins log moderation actions" on public.moderation_actions
  for insert with check (public.is_admin(auth.uid()) and auth.uid() = admin_id);

-- ----------------------------------------------------------------------------
-- Supabase Storage Bucket & Policies for Profile Avatars
-- ----------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'avatars',
  'avatars',
  true,
  3145728, -- 3 MB max
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do nothing;

create policy "Public read access to avatars" on storage.objects
  for select using (bucket_id = 'avatars');

create policy "Users upload own avatar folder" on storage.objects
  for insert with check (
    bucket_id = 'avatars'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

create policy "Users update own avatar" on storage.objects
  for update using (
    bucket_id = 'avatars'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

create policy "Users delete own avatar" on storage.objects
  for delete using (
    bucket_id = 'avatars'
    and auth.uid()::text = (storage.foldername(name))[1]
  );
