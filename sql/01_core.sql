-- كل معلم يشوف ويعدّل صفوفه فقط. الحماية بالقاعدة نفسها (RLS)، والروابط المركبة بتمنع ربط سجل بصف معلم ثاني
create schema private;
revoke all on schema private from public, anon, authenticated;
create table private.tries(ip text not null, at timestamptz not null default now());
create index on private.tries(ip, at);
create table private.admins(user_id uuid primary key references auth.users on delete cascade);

create table public.teachers(
  id uuid primary key references auth.users on delete cascade, name text not null check (length(btrim(name)) between 2 and 50), phone text not null,
  school text not null default '' check (length(school) <= 80), directorate text not null default '' check (length(directorate) <= 80), created_at timestamptz not null default now());
create table public.classes(
  id uuid primary key default gen_random_uuid(), teacher uuid not null default auth.uid() references public.teachers on delete cascade,
  name text not null check (length(btrim(name)) between 1 and 40), subject text not null check (length(btrim(subject)) between 1 and 40), created_at timestamptz not null default now(), unique (id, teacher));
create index on public.classes(teacher);
create table public.students(
  id uuid primary key default gen_random_uuid(), teacher uuid not null default auth.uid() references public.teachers on delete cascade, class_id uuid not null,
  name text not null check (length(btrim(name)) between 2 and 60), phone text check (phone ~ '^07[789][0-9]{7}$'), pos int not null default 0, active boolean not null default true, created_at timestamptz not null default now(),
  foreign key (class_id, teacher) references public.classes(id, teacher) on delete cascade, unique (id, class_id, teacher), unique (id, teacher));
create index on public.students(class_id); create index on public.students(teacher);
-- يوم انسجّل حضوره، ومين كان غايب أو متأخر
create table public.days(
  teacher uuid not null default auth.uid() references public.teachers on delete cascade, class_id uuid not null, day date not null check (day between '2020-01-01' and '2100-01-01'),
  absent uuid[] not null default '{}' check (cardinality(absent) <= 100), late uuid[] not null default '{}' check (cardinality(late) <= 100), updated_at timestamptz not null default now(),
  primary key (class_id, day), foreign key (class_id, teacher) references public.classes(id, teacher) on delete cascade);
create index on public.days(teacher);
create table public.exams(
  id uuid primary key default gen_random_uuid(), teacher uuid not null default auth.uid() references public.teachers on delete cascade, class_id uuid not null,
  title text not null check (length(btrim(title)) between 1 and 80), day date not null,
  topics jsonb not null default '[]' check (jsonb_typeof(topics) = 'array' and jsonb_array_length(topics) <= 20), questions jsonb not null default '[]' check (jsonb_typeof(questions) = 'array' and jsonb_array_length(questions) <= 80 and pg_column_size(questions) < 200000),
  created_at timestamptz not null default now(), foreign key (class_id, teacher) references public.classes(id, teacher) on delete cascade, unique (id, class_id, teacher));
create index on public.exams(class_id); create index on public.exams(teacher);
create table public.marks(
  exam_id uuid not null, student_id uuid not null, class_id uuid not null, teacher uuid not null default auth.uid() references public.teachers on delete cascade,
  away boolean not null default false, form int not null default 0 check (form in (0, 1)), answers jsonb not null default '{}' check (jsonb_typeof(answers) = 'object' and pg_column_size(answers) < 8000), updated_at timestamptz not null default now(),
  primary key (exam_id, student_id), foreign key (exam_id, class_id, teacher) references public.exams(id, class_id, teacher) on delete cascade, foreign key (student_id, class_id, teacher) references public.students(id, class_id, teacher) on delete cascade);
create index on public.marks(student_id); create index on public.marks(teacher);
create table public.feedback(id bigint generated always as identity primary key, teacher uuid not null default auth.uid() references public.teachers on delete cascade, body text not null check (length(btrim(body)) between 1 and 2000), created_at timestamptz not null default now());
create index on public.feedback(teacher);

do $$ declare t text; begin
  foreach t in array array['teachers','classes','students','days','exams','marks','feedback'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
  end loop;
  foreach t in array array['classes','students','days','exams','marks'] loop
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('create policy mine on public.%I for all to authenticated using (teacher = (select auth.uid())) with check (teacher = (select auth.uid()))', t);
  end loop;
end $$;
grant select, update (name, school, directorate) on public.teachers to authenticated;
create policy mine on public.teachers for select to authenticated using (id = (select auth.uid()));
create policy mine_update on public.teachers for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));
grant insert (body) on public.feedback to authenticated;
create policy mine on public.feedback for insert to authenticated with check (teacher = (select auth.uid()));

-- سقوف تمنع الإساءة: 40 صف و2000 طالب و500 امتحان للمعلم
create function private.cap() returns trigger language plpgsql security definer set search_path = '' as $$
declare n bigint;
begin
  execute format('select count(*) from public.%I where teacher = $1', tg_table_name) into n using new.teacher;
  if n >= tg_argv[0]::int then raise exception 'too_many'; end if;
  return new;
end $$;
create trigger cap before insert on public.classes for each row execute function private.cap('40');
create trigger cap before insert on public.students for each row execute function private.cap('2000');
create trigger cap before insert on public.exams for each row execute function private.cap('500');
create trigger cap before insert on public.feedback for each row execute function private.cap('200');

-- للخادم فقط
create function public.signup_try(p_ip text) returns boolean language plpgsql security definer set search_path = '' as $$
begin
  delete from private.tries where at < now() - interval '1 day';
  if (select count(*) from private.tries where ip = md5('allouh' || p_ip) and at > now() - interval '1 hour') >= 10 then return false; end if;
  insert into private.tries(ip) values (md5('allouh' || p_ip)); return true;
end $$;
create function public.signup_teacher(p_user uuid, p_phone text, p_name text, p_school text, p_directorate text) returns void language sql security definer set search_path = '' as $$
  insert into public.teachers(id, phone, name, school, directorate) values (p_user, p_phone, btrim(p_name), btrim(p_school), btrim(p_directorate)) $$;
create function public.admin_user(p_admin uuid, p_phone text) returns uuid language sql stable security definer set search_path = '' as $$
  select id from public.teachers where phone = p_phone and exists (select 1 from private.admins where user_id = p_admin) $$;
-- شاشة ضياء: أعداد وآراء، بدون أسماء الطلاب ولا علاماتهم
create function public.admin_overview() returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not exists (select 1 from private.admins where user_id = (select auth.uid())) then return null; end if;
  return jsonb_build_object(
    'teachers', (select coalesce(jsonb_agg(x order by x.created_at desc), '[]') from (select t.name, t.phone, t.school, t.created_at, (select count(*) from public.classes c where c.teacher = t.id) classes, (select count(*) from public.exams e where e.teacher = t.id) exams,
      (select count(*) from public.marks m where m.teacher = t.id) marks, greatest((select max(updated_at) from public.marks m where m.teacher = t.id), (select max(updated_at) from public.days d where d.teacher = t.id)) last from public.teachers t) x),
    'feedback', (select coalesce(jsonb_agg(x order by x.created_at desc), '[]') from (select t.name, f.body, f.created_at from public.feedback f join public.teachers t on t.id = f.teacher order by f.created_at desc limit 200) x));
end $$;
revoke execute on all functions in schema public from public, anon, authenticated;
revoke execute on all functions in schema private from public, anon, authenticated;
grant execute on function public.admin_overview() to authenticated;
grant execute on function public.signup_try(text), public.signup_teacher(uuid, text, text, text, text), public.admin_user(uuid, text) to service_role;