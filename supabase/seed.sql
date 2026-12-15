-- ============================================================================
-- OFFSCRIPT — Production Base Seed Data (Configuration Only)
-- Does NOT create any fabricated student accounts.
-- ============================================================================

-- 1. NIT Jalandhar College Configuration
insert into public.colleges (id, name, short_name, email_domain, city, is_active)
values (
  '11111111-1111-4111-8111-111111111111',
  'Dr B R Ambedkar National Institute of Technology Jalandhar',
  'NIT Jalandhar',
  'nitj.ac.in',
  'Jalandhar',
  true
)
on conflict (email_domain) do nothing;

-- 2. NITJ Academic Branches (Database-backed & admin configurable)
insert into public.academic_branches (college_id, code, name, degree_type, sort_order) values
  ('11111111-1111-4111-8111-111111111111', 'CSE', 'Computer Science and Engineering', 'B.Tech', 1),
  ('11111111-1111-4111-8111-111111111111', 'ECE', 'Electronics and Communication Engineering', 'B.Tech', 2),
  ('11111111-1111-4111-8111-111111111111', 'IT', 'Information Technology', 'B.Tech', 3),
  ('11111111-1111-4111-8111-111111111111', 'EE', 'Electrical Engineering', 'B.Tech', 4),
  ('11111111-1111-4111-8111-111111111111', 'ME', 'Mechanical Engineering', 'B.Tech', 5),
  ('11111111-1111-4111-8111-111111111111', 'CE', 'Civil Engineering', 'B.Tech', 6),
  ('11111111-1111-4111-8111-111111111111', 'CHE', 'Chemical Engineering', 'B.Tech', 7),
  ('11111111-1111-4111-8111-111111111111', 'BT', 'Biotechnology', 'B.Tech', 8),
  ('11111111-1111-4111-8111-111111111111', 'IPE', 'Industrial and Production Engineering', 'B.Tech', 9),
  ('11111111-1111-4111-8111-111111111111', 'ICE', 'Instrumentation and Control Engineering', 'B.Tech', 10),
  ('11111111-1111-4111-8111-111111111111', 'TT', 'Textile Technology', 'B.Tech', 11),
  ('11111111-1111-4111-8111-111111111111', 'DS', 'Data Science and Engineering', 'B.Tech', 12),
  ('11111111-1111-4111-8111-111111111111', 'MTECH', 'Postgraduate Engineering (M.Tech)', 'M.Tech', 13),
  ('11111111-1111-4111-8111-111111111111', 'MSC', 'Master of Science (M.Sc)', 'M.Sc', 14),
  ('11111111-1111-4111-8111-111111111111', 'MBA', 'Master of Business Administration', 'MBA', 15),
  ('11111111-1111-4111-8111-111111111111', 'PHD', 'Doctoral Research (Ph.D)', 'Ph.D', 16)
on conflict (college_id, code) do nothing;

-- 3. Academic Years
insert into public.academic_years (college_id, label, year_number, sort_order) values
  ('11111111-1111-4111-8111-111111111111', '1st Year', 1, 1),
  ('11111111-1111-4111-8111-111111111111', '2nd Year', 2, 2),
  ('11111111-1111-4111-8111-111111111111', '3rd Year', 3, 3),
  ('11111111-1111-4111-8111-111111111111', '4th Year', 4, 4),
  ('11111111-1111-4111-8111-111111111111', 'Postgraduate / Research', 5, 5)
on conflict (college_id, label) do nothing;

-- 4. Approved Campus Study Locations (Admin-configurable; no fabricated schedules)
insert into public.campus_locations (college_id, name, building, description) values
  ('11111111-1111-4111-8111-111111111111', 'Central Library', 'Main Campus', 'Primary library study space for quiet and collaborative sessions.'),
  ('11111111-1111-4111-8111-111111111111', 'Reading Room', 'Library Wing', 'Dedicated quiet reading area for focused solo or silent group work.'),
  ('11111111-1111-4111-8111-111111111111', 'Campus Commons / Courtyard', 'Academic Block', 'Open public campus space suited for casual conversation and group brainstorming.')
on conflict (college_id, name) do nothing;

-- 5. Session Types
insert into public.session_types (slug, label, description, sort_order) values
  ('silent_study', 'Silent study', 'Quiet parallel focus with zero distractions.', 1),
  ('collaborative_study', 'Collaborative study', 'Problem solving, peer review, and whiteboarding together.', 2),
  ('casual_study_and_conversation', 'Casual study and conversation', 'Light studying paired with relaxed conversation.', 3),
  ('group_study', 'Group study', 'Small group exam prep, projects, or shared topics.', 4),
  ('coffee_and_study', 'Coffee and study', 'Low-pressure study break or reading over coffee.', 5)
on conflict (slug) do nothing;

-- 6. Interests Catalog
insert into public.interests (name, category) values
  ('Competitive Programming', 'academics'),
  ('Systems & Cloud', 'academics'),
  ('Machine Learning', 'academics'),
  ('Product Design', 'creative'),
  ('Photography', 'creative'),
  ('Indie Music', 'culture'),
  ('Cinema & Storytelling', 'culture'),
  ('Fiction & Essays', 'reading'),
  ('Non-Fiction & Psychology', 'reading'),
  ('Entrepreneurship', 'career'),
  ('Robotics & Hardware', 'academics'),
  ('Badminton', 'sports'),
  ('Table Tennis', 'sports'),
  ('Running & Fitness', 'sports'),
  ('Chess', 'hobbies'),
  ('Sketching & Illustration', 'creative'),
  ('Debate & MUN', 'campus'),
  ('Open Source', 'academics'),
  ('Finance & Markets', 'academics'),
  ('Specialty Coffee', 'lifestyle')
on conflict (name) do nothing;
