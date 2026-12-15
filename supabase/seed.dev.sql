-- ============================================================================
-- OFFSCRIPT — LOCAL DEVELOPMENT ONLY Demo Seed Data
-- Clearly labelled demo accounts for local development & testing only.
-- DO NOT run in production!
-- ============================================================================

-- Demo auth users (passwords: "OffscriptDemo!2026" hashed via pgcrypto crypt)
do $$
declare
  v_college_id uuid := '11111111-1111-4111-8111-111111111111';
  v_cse_id uuid;
  v_ece_id uuid;
  v_me_id uuid;
  v_ds_id uuid;
  v_yr2_id uuid;
  v_yr3_id uuid;
  v_yr4_id uuid;
  v_lib_id uuid;
  v_read_id uuid;
  v_u1 uuid := 'aaaa1111-1111-4111-8111-111111111111';
  v_u2 uuid := 'aaaa2222-2222-4222-8222-222222222222';
  v_u3 uuid := 'aaaa3333-3333-4333-8333-333333333333';
  v_admin uuid := 'aaaa9999-9999-4999-8999-999999999999';
begin
  select id into v_cse_id from public.academic_branches where college_id = v_college_id and code = 'CSE';
  select id into v_ece_id from public.academic_branches where college_id = v_college_id and code = 'ECE';
  select id into v_me_id from public.academic_branches where college_id = v_college_id and code = 'ME';
  select id into v_ds_id from public.academic_branches where college_id = v_college_id and code = 'DS';
  select id into v_yr2_id from public.academic_years where college_id = v_college_id and year_number = 2;
  select id into v_yr3_id from public.academic_years where college_id = v_college_id and year_number = 3;
  select id into v_yr4_id from public.academic_years where college_id = v_college_id and year_number = 4;
  select id into v_lib_id from public.campus_locations where college_id = v_college_id and name = 'Central Library';
  select id into v_read_id from public.campus_locations where college_id = v_college_id and name = 'Reading Room';

  -- Insert auth users if not present (local dev Supabase only)
  insert into auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at, raw_user_meta_data, created_at, updated_at)
  values
    (v_u1, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'demo.aarav@nitj.ac.in', crypt('OffscriptDemo!2026', gen_salt('bf')), now(), '{"full_name":"[Demo] Aarav Sharma"}', now(), now()),
    (v_u2, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'demo.meera@nitj.ac.in', crypt('OffscriptDemo!2026', gen_salt('bf')), now(), '{"full_name":"[Demo] Meera Nair"}', now(), now()),
    (v_u3, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'demo.kabir@nitj.ac.in', crypt('OffscriptDemo!2026', gen_salt('bf')), now(), '{"full_name":"[Demo] Kabir Verma"}', now(), now()),
    (v_admin, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'demo.admin@nitj.ac.in', crypt('OffscriptDemo!2026', gen_salt('bf')), now(), '{"full_name":"[Demo] Campus Moderator"}', now(), now())
  on conflict (id) do nothing;

  update public.profiles
  set branch_id = v_cse_id, academic_year_id = v_yr3_id,
      bio = '[Demo Account] Exploring systems design, indie cinema, and quiet library evenings.',
      intentions = array['study_partner', 'make_friends'],
      hobbies = array['Sketching', 'Badminton'],
      favourite_music = 'Prateek Kuhad, Khruangbin',
      favourite_movies = 'Past Lives, Before Sunrise',
      preferred_study_timings = array['Evening (5 PM - 8 PM)', 'Night (8 PM - 11 PM)'],
      preferred_study_location_id = v_lib_id,
      preferred_study_style = 'silent_study',
      availability_note = 'Weekdays after 5 PM at Central Library',
      availability_slots = '[{"day":"Mon","window":"17:00-20:00"},{"day":"Wed","window":"17:00-20:00"}]'::jsonb,
      onboarding_completed = true,
      email_verified = true
  where id = v_u1;

  update public.profiles
  set branch_id = v_ece_id, academic_year_id = v_yr2_id,
      bio = '[Demo Account] Embedded systems student who enjoys reading design essays over coffee.',
      intentions = array['study_partner', 'social_connections'],
      hobbies = array['Photography', 'Chess'],
      favourite_music = 'Lifafa, Cigarettes After Sex',
      favourite_movies = 'Lost in Translation',
      preferred_study_timings = array['Afternoon (2 PM - 5 PM)', 'Evening (5 PM - 8 PM)'],
      preferred_study_location_id = v_read_id,
      preferred_study_style = 'casual_study_and_conversation',
      availability_note = 'Tue & Thu afternoons in the Reading Room',
      availability_slots = '[{"day":"Tue","window":"14:00-18:00"},{"day":"Wed","window":"17:00-20:00"}]'::jsonb,
      onboarding_completed = true,
      email_verified = true
  where id = v_u2;

  update public.profiles
  set branch_id = v_me_id, academic_year_id = v_yr4_id,
      bio = '[Demo Account] Mechanical final year preparing for placements and always up for a library focus sprint.',
      intentions = array['make_friends', 'open_to_anything'],
      hobbies = array['Running', 'Table Tennis'],
      preferred_study_timings = array['Morning (9 AM - 12 PM)', 'Evening (5 PM - 8 PM)'],
      preferred_study_location_id = v_lib_id,
      preferred_study_style = 'collaborative_study',
      availability_note = 'Flexible evenings',
      availability_slots = '[{"day":"Mon","window":"17:00-20:00"},{"day":"Fri","window":"16:00-19:00"}]'::jsonb,
      onboarding_completed = true,
      email_verified = true
  where id = v_u3;

  update public.profiles
  set branch_id = v_ds_id, academic_year_id = v_yr4_id,
      bio = '[Demo Account] OFFSCRIPT campus moderator account.',
      onboarding_completed = true,
      email_verified = true
  where id = v_admin;

  update public.user_preferences
  set study_roulette_opt_in = true, roulette_window = 'today_evening', roulette_session_type = 'casual_study_and_conversation'
  where user_id in (v_u1, v_u2);

  insert into public.admin_roles (user_id, role)
  values (v_admin, 'super_admin')
  on conflict (user_id) do nothing;
end $$;
