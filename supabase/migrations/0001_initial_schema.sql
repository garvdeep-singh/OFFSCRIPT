-- ============================================================================
-- OFFSCRIPT — 0001 Initial Database Schema
-- Normalized, multi-college-ready PostgreSQL schema for Supabase
-- ============================================================================

create extension if not exists "pgcrypto";

-- ----------------------------------------------------------------------------
-- 1. Colleges & Configurable Campus Metadata
-- ----------------------------------------------------------------------------
create table if not exists public.colleges (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  short_name text not null,
  email_domain text not null unique,
  city text not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.academic_branches (
  id uuid primary key default gen_random_uuid(),
  college_id uuid not null references public.colleges(id) on delete cascade,
  code text not null,
  name text not null,
  degree_type text not null default 'B.Tech',
  is_active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (college_id, code)
);

create table if not exists public.academic_years (
  id uuid primary key default gen_random_uuid(),
  college_id uuid not null references public.colleges(id) on delete cascade,
  label text not null,
  year_number integer not null check (year_number between 1 and 7),
  is_active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (college_id, label)
);

create table if not exists public.campus_locations (
  id uuid primary key default gen_random_uuid(),
  college_id uuid not null references public.colleges(id) on delete cascade,
  name text not null,
  building text,
  description text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (college_id, name)
);

create table if not exists public.session_types (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  label text not null,
  description text,
  is_active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- 2. Profiles, Private Account Info, Preferences & Interests
-- ----------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  college_id uuid not null references public.colleges(id) on delete restrict,
  full_name text not null check (char_length(trim(full_name)) between 2 and 80),
  avatar_url text,
  branch_id uuid references public.academic_branches(id) on delete set null,
  academic_year_id uuid references public.academic_years(id) on delete set null,
  bio text not null default '' check (char_length(bio) <= 400),
  intentions text[] not null default array['study_partner']::text[],
  hobbies text[] not null default array[]::text[],
  favourite_music text check (favourite_music is null or char_length(favourite_music) <= 140),
  favourite_movies text check (favourite_movies is null or char_length(favourite_movies) <= 140),
  instagram_username text check (instagram_username is null or char_length(instagram_username) <= 60),
  preferred_study_timings text[] not null default array[]::text[],
  preferred_study_location_id uuid references public.campus_locations(id) on delete set null,
  preferred_study_style text check (
    preferred_study_style is null or preferred_study_style in (
      'silent_study', 'collaborative_study', 'casual_study_and_conversation', 'group_study', 'coffee_and_study'
    )
  ),
  availability_note text check (availability_note is null or char_length(availability_note) <= 180),
  availability_slots jsonb not null default '[]'::jsonb,
  onboarding_completed boolean not null default false,
  email_verified boolean not null default false,
  account_status text not null default 'active' check (
    account_status in ('active', 'suspended', 'banned', 'deactivated', 'deletion_requested')
  ),
  suspended_until timestamptz,
  last_active_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Sensitive account metadata isolated from public profile queries
create table if not exists public.account_private (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  institutional_email text not null unique,
  deletion_requested_at timestamptz,
  deletion_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.user_preferences (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  discoverable boolean not null default true,
  show_availability boolean not null default true,
  show_instagram boolean not null default false,
  show_study_sessions boolean not null default true,
  show_music_movies boolean not null default true,
  study_roulette_opt_in boolean not null default false,
  roulette_window text not null default 'today_evening',
  roulette_session_type text not null default 'casual_study_and_conversation',
  roulette_duration_minutes integer not null default 60 check (roulette_duration_minutes between 30 and 240),
  roulette_group_preference text not null default 'individual' check (roulette_group_preference in ('individual', 'group', 'either')),
  roulette_subject text,
  preferred_branch_ids uuid[] not null default array[]::uuid[],
  preferred_year_ids uuid[] not null default array[]::uuid[],
  preferred_intentions text[] not null default array[]::text[],
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.interests (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  category text not null default 'general',
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.profile_interests (
  profile_id uuid not null references public.profiles(id) on delete cascade,
  interest_id uuid not null references public.interests(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (profile_id, interest_id)
);

-- ----------------------------------------------------------------------------
-- 3. Discovery Skips, Connection Requests & Mutual Connections
-- ----------------------------------------------------------------------------
create table if not exists public.profile_skips (
  user_id uuid not null references public.profiles(id) on delete cascade,
  skipped_user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, skipped_user_id),
  check (user_id <> skipped_user_id)
);

create table if not exists public.connection_requests (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid not null references public.profiles(id) on delete cascade,
  receiver_id uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'accepted', 'declined', 'cancelled')),
  intro_note text check (intro_note is null or char_length(intro_note) <= 280),
  responded_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (sender_id <> receiver_id),
  unique (sender_id, receiver_id)
);

create table if not exists public.connections (
  id uuid primary key default gen_random_uuid(),
  user_a_id uuid not null references public.profiles(id) on delete cascade,
  user_b_id uuid not null references public.profiles(id) on delete cascade,
  request_id uuid references public.connection_requests(id) on delete set null,
  created_at timestamptz not null default now(),
  check (user_a_id < user_b_id),
  unique (user_a_id, user_b_id)
);

-- ----------------------------------------------------------------------------
-- 4. Private Conversations & Realtime Messaging
-- ----------------------------------------------------------------------------
create table if not exists public.conversations (
  id uuid primary key default gen_random_uuid(),
  connection_id uuid not null unique references public.connections(id) on delete cascade,
  last_message_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.conversation_participants (
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  last_read_at timestamptz,
  created_at timestamptz not null default now(),
  primary key (conversation_id, user_id)
);

create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  sender_id uuid not null references public.profiles(id) on delete cascade,
  body text not null check (char_length(trim(body)) between 1 and 2000),
  created_at timestamptz not null default now(),
  edited_at timestamptz,
  deleted_at timestamptz
);

-- ----------------------------------------------------------------------------
-- 5. Study Sessions & Participants
-- ----------------------------------------------------------------------------
create table if not exists public.study_sessions (
  id uuid primary key default gen_random_uuid(),
  college_id uuid not null references public.colleges(id) on delete restrict,
  host_id uuid not null references public.profiles(id) on delete cascade,
  title text not null check (char_length(trim(title)) between 3 and 120),
  description text not null default '' check (char_length(description) <= 600),
  session_date date not null,
  start_time time not null,
  starts_at timestamptz not null,
  duration_minutes integer not null check (duration_minutes between 15 and 480),
  location_id uuid not null references public.campus_locations(id) on delete restrict,
  session_type text not null check (
    session_type in ('silent_study', 'collaborative_study', 'casual_study_and_conversation', 'group_study', 'coffee_and_study')
  ),
  max_participants integer not null check (max_participants between 2 and 30),
  subject_tag text check (subject_tag is null or char_length(subject_tag) <= 80),
  approval_required boolean not null default false,
  status text not null default 'upcoming' check (status in ('upcoming', 'cancelled', 'completed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.session_participants (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.study_sessions(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'confirmed' check (status in ('pending', 'confirmed', 'declined', 'left', 'removed')),
  joined_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (session_id, user_id)
);

-- ----------------------------------------------------------------------------
-- 6. Notifications
-- ----------------------------------------------------------------------------
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  type text not null check (
    type in (
      'connection_request',
      'connection_accepted',
      'new_message',
      'session_invitation',
      'session_join_request',
      'session_join_accepted',
      'session_join_declined',
      'session_reminder',
      'session_updated',
      'session_cancelled',
      'moderation_update'
    )
  ),
  title text not null,
  body text not null,
  link_url text,
  actor_id uuid references public.profiles(id) on delete set null,
  entity_type text,
  entity_id uuid,
  is_read boolean not null default false,
  read_at timestamptz,
  created_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- 7. Safety, Blocking, Reporting, Admin Roles & Audit Trail
-- ----------------------------------------------------------------------------
create table if not exists public.user_blocks (
  id uuid primary key default gen_random_uuid(),
  blocker_id uuid not null references public.profiles(id) on delete cascade,
  blocked_id uuid not null references public.profiles(id) on delete cascade,
  reason text check (reason is null or char_length(reason) <= 240),
  created_at timestamptz not null default now(),
  check (blocker_id <> blocked_id),
  unique (blocker_id, blocked_id)
);

create table if not exists public.user_reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles(id) on delete cascade,
  reported_user_id uuid not null references public.profiles(id) on delete cascade,
  category text not null check (
    category in (
      'harassment',
      'spam',
      'impersonation',
      'inappropriate_behaviour',
      'unwanted_advances',
      'fake_profile',
      'other'
    )
  ),
  description text not null check (char_length(trim(description)) between 10 and 1200),
  evidence_notes text check (evidence_notes is null or char_length(evidence_notes) <= 600),
  context_type text,
  context_id uuid,
  status text not null default 'pending' check (status in ('pending', 'under_review', 'resolved', 'dismissed')),
  moderation_notes text,
  reviewed_by uuid references public.profiles(id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (reporter_id <> reported_user_id)
);

create table if not exists public.admin_roles (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  role text not null check (role in ('moderator', 'admin', 'super_admin')),
  granted_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.moderation_actions (
  id uuid primary key default gen_random_uuid(),
  admin_id uuid not null references public.profiles(id) on delete restrict,
  target_user_id uuid references public.profiles(id) on delete set null,
  report_id uuid references public.user_reports(id) on delete set null,
  action_type text not null check (
    action_type in ('warning', 'suspend', 'ban', 'restore', 'report_status_change', 'config_update')
  ),
  reason text not null,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.platform_announcements (
  id uuid primary key default gen_random_uuid(),
  college_id uuid references public.colleges(id) on delete cascade,
  title text not null check (char_length(trim(title)) between 3 and 120),
  body text not null check (char_length(trim(body)) between 3 and 500),
  is_active boolean not null default true,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- 8. Indexes for Efficient Queries & Pagination
-- ----------------------------------------------------------------------------
create index if not exists idx_profiles_college_status on public.profiles(college_id, account_status, onboarding_completed);
create index if not exists idx_profiles_branch_year on public.profiles(branch_id, academic_year_id);
create index if not exists idx_profile_interests_interest on public.profile_interests(interest_id);
create index if not exists idx_connection_requests_receiver_status on public.connection_requests(receiver_id, status);
create index if not exists idx_connection_requests_sender_status on public.connection_requests(sender_id, status);
create index if not exists idx_connections_user_a on public.connections(user_a_id);
create index if not exists idx_connections_user_b on public.connections(user_b_id);
create index if not exists idx_messages_conversation_created on public.messages(conversation_id, created_at desc);
create index if not exists idx_study_sessions_college_starts on public.study_sessions(college_id, status, starts_at);
create index if not exists idx_study_sessions_host on public.study_sessions(host_id);
create index if not exists idx_session_participants_session_status on public.session_participants(session_id, status);
create index if not exists idx_session_participants_user on public.session_participants(user_id, status);
create index if not exists idx_notifications_user_unread on public.notifications(user_id, is_read, created_at desc);
create index if not exists idx_user_blocks_blocker on public.user_blocks(blocker_id);
create index if not exists idx_user_blocks_blocked on public.user_blocks(blocked_id);
create index if not exists idx_user_reports_status_created on public.user_reports(status, created_at desc);
create index if not exists idx_moderation_actions_created on public.moderation_actions(created_at desc);
