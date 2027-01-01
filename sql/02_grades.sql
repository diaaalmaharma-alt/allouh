-- سجل الفصل: أقسام العلامة (parts) لكل صف وفصل، وعلامات كل طالب فيها
create table public.books(
  class_id uuid not null, term int not null check (term in (1, 2)), teacher uuid not null default auth.uid() references public.teachers on delete cascade,
  parts jsonb not null check (jsonb_typeof(parts) = 'array' and jsonb_array_length(parts) between 1 and 30 and pg_column_size(parts) < 8000), updated_at timestamptz not null default now(),
  primary key (class_id, term), foreign key (class_id, teacher) references public.classes(id, teacher) on delete cascade);
create index on public.books(teacher);
create table public.grades(
  class_id uuid not null, term int not null check (term in (1, 2)), student_id uuid not null, teacher uuid not null default auth.uid() references public.teachers on delete cascade,
  vals jsonb not null default '{}' check (jsonb_typeof(vals) = 'object' and pg_column_size(vals) < 4000), updated_at timestamptz not null default now(),
  primary key (student_id, term), foreign key (student_id, class_id, teacher) references public.students(id, class_id, teacher) on delete cascade);
create index on public.grades(class_id, term); create index on public.grades(teacher);
do $$ declare t text; begin
  foreach t in array array['books','grades'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('create policy mine on public.%I for all to authenticated using (teacher = (select auth.uid())) with check (teacher = (select auth.uid()))', t);
  end loop;
end $$;
