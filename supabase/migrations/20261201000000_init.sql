-- =====================================================================
-- 이음 DB 초기 설정 (초안)
-- 기준: 아키텍처·통일 명세서 6장(테이블·값 제약), 7장(RLS), 10장(시간 규칙)
-- 담당: 건호. 테이블 구조를 바꾸려면 명세서를 먼저 고치고 팀에 알린 뒤 새 migration 파일로 추가합니다.
-- 실행: Supabase 대시보드 > SQL Editor에 이 파일 전체를 붙여 넣고 Run (빈 프로젝트에서 한 번만)
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. 테이블 (14개)
-- ---------------------------------------------------------------------

-- 사용자 1명. id = Supabase 로그인 계정(auth.users)의 id. 가입 트리거가 자동으로 만듦(아래 4번)
create table public.profiles (
  id            uuid primary key references auth.users (id) on delete cascade,
  role          text not null check (role in ('teacher', 'student', 'parent')),
  name          text not null check (char_length(name) > 0),
  link_code     text unique,                                   -- 학생만. 학부모 연결 코드 6자리
  pseudonym_id  uuid not null unique default gen_random_uuid(), -- AI에 넘길 가명 ID
  created_at    timestamptz not null default now(),
  constraint profiles_link_code_only_student check ((role = 'student') = (link_code is not null))
);

-- 반
create table public.classes (
  id           uuid primary key default gen_random_uuid(),
  teacher_id   uuid not null references public.profiles (id) on delete cascade,
  name         text not null check (char_length(name) > 0),
  grade        text not null check (char_length(grade) > 0),
  invite_code  text not null unique,
  created_at   timestamptz not null default now()
);

-- 반의 반복 수업. 한 반은 하루에 수업 1번 → (class_id, weekday) 중복 불가
create table public.class_schedules (
  id          uuid primary key default gen_random_uuid(),
  class_id    uuid not null references public.classes (id) on delete cascade,
  weekday     smallint not null check (weekday between 0 and 6), -- 0=일 … 6=토
  start_time  time not null,                                      -- 한국 시간
  end_time    time not null,                                      -- 한국 시간
  created_at  timestamptz not null default now(),
  constraint class_schedules_time_order check (end_time > start_time),
  constraint class_schedules_one_per_day unique (class_id, weekday)
);

-- 반에 들어온 학생. 학생 1명은 반 1개에만
create table public.class_members (
  id          uuid primary key default gen_random_uuid(),
  class_id    uuid not null references public.classes (id) on delete cascade,
  student_id  uuid not null unique references public.profiles (id) on delete cascade,
  created_at  timestamptz not null default now()
);

-- 학부모와 자녀 연결
create table public.parent_links (
  id          uuid primary key default gen_random_uuid(),
  parent_id   uuid not null references public.profiles (id) on delete cascade,
  student_id  uuid not null references public.profiles (id) on delete cascade,
  created_at  timestamptz not null default now(),
  constraint parent_links_unique unique (parent_id, student_id)
);

-- 동의 기록
create table public.consents (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.profiles (id) on delete cascade, -- 동의한 사람
  student_id  uuid not null references public.profiles (id) on delete cascade, -- 대상 학생
  type        text not null check (type in (
                'ai_notice', 'service', 'parent_report',   -- S1 (학생 본인)
                'guardian', 'overseas_transfer',           -- P1-02 (학부모)
                'ai_improvement'                           -- P1-03 (학부모, 선택)
              )),
  agreed      boolean not null,
  created_at  timestamptz not null default now(),
  constraint consents_unique unique (user_id, student_id, type),
  constraint consents_only_optional_can_refuse check (agreed or type = 'ai_improvement')
);

-- 기록된 수업 1회. 선생님이 T1에서 처음 저장할 때 생김. 기록 전 수업은 시간표로 계산만 함
create table public.lessons (
  id            uuid primary key default gen_random_uuid(),
  class_id      uuid not null references public.classes (id) on delete cascade,
  lesson_date   date not null,
  starts_at     timestamptz not null,
  ends_at       timestamptz not null,
  topic         text not null check (char_length(topic) > 0),                            -- 학생에게 보임
  content       text not null check (char_length(content) between 1 and 300),           -- 학생에게 안 보임
  points        text[] not null check (cardinality(points) between 1 and 3),           -- 학생에게는 회고 화면에서만
  homework      text,                                                                    -- 숙제 없음이면 null
  homework_due  date,
  updated_at    timestamptz not null default now(),
  created_at    timestamptz not null default now(),
  constraint lessons_one_per_day unique (class_id, lesson_date),
  constraint lessons_time_order check (ends_at > starts_at),
  constraint lessons_homework_pair check ((homework is null) = (homework_due is null))
);

-- 학생의 날짜별 할 일
create table public.plans (
  id          uuid primary key default gen_random_uuid(),
  student_id  uuid not null references public.profiles (id) on delete cascade,
  lesson_id   uuid not null references public.lessons (id) on delete cascade,
  plan_date   date not null,
  task        text not null check (char_length(task) > 0),
  created_at  timestamptz not null default now()
);

-- 수업 1회에 대한 복습. 학생·수업마다 1개
create table public.review_sessions (
  id              uuid primary key default gen_random_uuid(),
  student_id      uuid not null references public.profiles (id) on delete cascade,
  lesson_id       uuid not null references public.lessons (id) on delete cascade,
  summary         text,     -- AI-05
  stuck_concepts  text[],   -- AI-05
  ended_at        timestamptz,
  created_at      timestamptz not null default now(),
  constraint review_sessions_unique unique (student_id, lesson_id)
);

-- 막힌 문제
create table public.problems (
  id               uuid primary key default gen_random_uuid(),
  session_id       uuid not null references public.review_sessions (id) on delete cascade,
  image_path       text not null,  -- Storage problem-images 버킷: {학생 id}/{문제 id}.jpg
  hints_used       smallint not null default 0 check (hints_used between 0 and 3),
  solution_viewed  boolean not null default false,
  created_at       timestamptz not null default now()
);

-- 복습 대화 한 줄
create table public.review_messages (
  id          uuid primary key default gen_random_uuid(),
  session_id  uuid not null references public.review_sessions (id) on delete cascade,
  sender      text not null check (sender in ('student', 'ai')),
  kind        text not null check (kind in ('chat', 'hint', 'solution')),
  problem_id  uuid references public.problems (id) on delete cascade, -- 힌트·풀이일 때만
  content     text not null,
  created_at  timestamptz not null default now(),
  constraint review_messages_problem_kind check ((kind = 'chat') = (problem_id is null))
);

-- 회고. 학생·수업마다 1개. 저장 후 수정·삭제 불가 (RLS에서 update/delete 정책을 만들지 않음)
create table public.reflections (
  id               uuid primary key default gen_random_uuid(),
  student_id       uuid not null references public.profiles (id) on delete cascade,
  lesson_id        uuid not null references public.lessons (id) on delete cascade,
  execution        text not null check (execution in ('done', 'half', 'none')),
  confused_points  text[] not null default '{}',
  confused_note    text,
  understanding    smallint not null check (understanding between 1 and 5),
  created_at       timestamptz not null default now(),
  constraint reflections_unique unique (student_id, lesson_id)
);

-- 수업 1회에 대한 반 학습 현황(T2). 만들어진 시점의 기록으로 고정
create table public.class_insights (
  id                 uuid primary key default gen_random_uuid(),
  lesson_id          uuid not null unique references public.lessons (id) on delete cascade,
  plan_rate          smallint check (plan_rate between 0 and 100),
  review_count       smallint check (review_count >= 0),
  avg_understanding  numeric(3, 2),
  student_status     jsonb not null default '[]'::jsonb, -- [{student_id, planned, reviewed, reflected, plan_rate, understanding}]
  stuck_concepts     text[] not null default '{}',
  suggestion         text,
  created_at         timestamptz not null default now()
);

-- 학부모 주간 리포트(P2)
create table public.weekly_reports (
  id                 uuid primary key default gen_random_uuid(),
  student_id         uuid not null references public.profiles (id) on delete cascade,
  week_start         date not null check (extract(isodow from week_start) = 1), -- 그 주 월요일
  plan_rate          smallint check (plan_rate between 0 and 100),
  review_count       smallint check (review_count >= 0),
  avg_understanding  numeric(3, 2),
  ai_summary         text,
  created_at         timestamptz not null default now(),
  constraint weekly_reports_unique unique (student_id, week_start)
);

-- 자주 조회하는 칸의 인덱스
create index on public.classes (teacher_id);
create index on public.class_schedules (class_id);
create index on public.class_members (class_id);
create index on public.parent_links (student_id);
create index on public.consents (student_id);
create index on public.plans (student_id, lesson_id);
create index on public.review_sessions (lesson_id);
create index on public.problems (session_id);
create index on public.review_messages (session_id);
create index on public.reflections (lesson_id);
create index on public.weekly_reports (student_id);

-- ---------------------------------------------------------------------
-- 2. 공통 함수
-- ---------------------------------------------------------------------

-- 6자리 코드(초대 코드·연결 코드). 영문 대문자 + 숫자, 헷갈리는 글자(0, O, 1, I) 제외
create or replace function public.generate_code()
returns text
language plpgsql
volatile
set search_path = ''
as $$
declare
  chars constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  result text := '';
begin
  for i in 1..6 loop
    result := result || substr(chars, 1 + floor(random() * length(chars))::int, 1);
  end loop;
  return result;
end;
$$;

-- lessons.updated_at 자동 갱신
create or replace function public.touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger lessons_touch_updated_at
  before update on public.lessons
  for each row execute function public.touch_updated_at();

-- ---------------------------------------------------------------------
-- 3. 권한 확인용 함수 (RLS에서 사용. security definer라 RLS를 다시 타지 않음)
-- ---------------------------------------------------------------------

create or replace function public.my_role()
returns text language sql stable security definer set search_path = '' as $$
  select role from public.profiles where id = auth.uid();
$$;

-- 내가 이 반의 선생님인가
create or replace function public.is_teacher_of_class(p_class_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.classes where id = p_class_id and teacher_id = auth.uid());
$$;

-- 학생이 속한 반 id (학생이 아니거나 반이 없으면 null)
create or replace function public.my_class_id()
returns uuid language sql stable security definer set search_path = '' as $$
  select class_id from public.class_members where student_id = auth.uid();
$$;

-- 내가 이 학생의 반 선생님인가
create or replace function public.is_teacher_of_student(p_student_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
    from public.class_members cm
    join public.classes c on c.id = cm.class_id
    where cm.student_id = p_student_id and c.teacher_id = auth.uid()
  );
$$;

-- 내가 이 학생의 학부모인가
create or replace function public.is_parent_of(p_student_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.parent_links where parent_id = auth.uid() and student_id = p_student_id);
$$;

-- 학생 앱 잠금 해제 조건 (명세서 6장 consents)
-- ① 학생 본인의 ai_notice·service·parent_report 동의
-- ② 연결된 학부모의 guardian·overseas_transfer 동의
create or replace function public.is_student_unlocked(p_student_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select
    (select count(*) from public.consents
      where student_id = p_student_id and user_id = p_student_id and agreed
        and type in ('ai_notice', 'service', 'parent_report')) = 3
    and exists (
      select 1 from public.parent_links pl
      where pl.student_id = p_student_id
        and (select count(*) from public.consents c
              where c.student_id = p_student_id and c.user_id = pl.parent_id and c.agreed
                and c.type in ('guardian', 'overseas_transfer')) = 2
    );
$$;

-- 학생이 이 수업에 들어갈 수 있는가: 내 반의 기록된 수업 + 수업이 끝남 + 잠금 해제
create or replace function public.can_student_use_lesson(p_lesson_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.lessons l
    where l.id = p_lesson_id
      and l.class_id = public.my_class_id()
      and l.ends_at <= now()
  ) and public.is_student_unlocked(auth.uid());
$$;

-- 이 복습 기록이 내 것인가
create or replace function public.is_my_session(p_session_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.review_sessions where id = p_session_id and student_id = auth.uid());
$$;

-- ---------------------------------------------------------------------
-- 4. 가입 트리거: auth.users에 계정이 생기면 profiles 행을 자동으로 만듦
--    가입 화면에서 supabase.auth.signUp({ options: { data: { role, name } } })로 넘긴 값을 사용
-- ---------------------------------------------------------------------

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_role text := new.raw_user_meta_data ->> 'role';
  v_name text := coalesce(nullif(new.raw_user_meta_data ->> 'name', ''), '이름 없음');
  v_code text;
begin
  if v_role is null or v_role not in ('teacher', 'student', 'parent') then
    raise exception '가입 정보에 역할(role)이 없거나 올바르지 않습니다';
  end if;

  if v_role = 'student' then
    loop
      v_code := public.generate_code();
      exit when not exists (select 1 from public.profiles where link_code = v_code);
    end loop;
  end if;

  insert into public.profiles (id, role, name, link_code)
  values (new.id, v_role, v_name, v_code);
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------
-- 5. 학생용 뷰와 함수
-- ---------------------------------------------------------------------

-- 학생이 읽는 수업 정보: 수업 내용(content)과 강조 포인트(points)는 뺌
-- 뷰 소유자 권한으로 실행되므로 WHERE에서 내 반 수업만 거름
create or replace view public.lessons_for_students
with (security_barrier = true)
as
  select id, class_id, lesson_date, starts_at, ends_at, topic, homework, homework_due, updated_at
  from public.lessons
  where class_id = public.my_class_id();

-- 회고(S4) 선택지용 강조 포인트. 그 수업의 복습을 마친 학생에게만 돌려줌
create or replace function public.get_reflection_points(p_lesson_id uuid)
returns text[]
language sql
stable
security definer
set search_path = ''
as $$
  select l.points
  from public.lessons l
  join public.review_sessions rs on rs.lesson_id = l.id
  where l.id = p_lesson_id
    and rs.student_id = auth.uid()
    and rs.ended_at is not null;
$$;

-- 화면 접근 확인(proxy.ts)에서 한 번에 부르는 함수
create or replace function public.get_my_access()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'role', p.role,
    'student_unlocked', case when p.role = 'student' then public.is_student_unlocked(p.id) end,
    'parent_ready', case when p.role = 'parent' then exists (
        select 1 from public.parent_links pl
        where pl.parent_id = p.id
          and (select count(*) from public.consents c
                where c.user_id = p.id and c.student_id = pl.student_id and c.agreed
                  and c.type in ('guardian', 'overseas_transfer')) = 2
      ) end
  )
  from public.profiles p
  where p.id = auth.uid();
$$;

-- ---------------------------------------------------------------------
-- 6. RLS (명세서 7장). 모든 테이블에 켜고, 아래에 없는 접근은 모두 막힘
--    서버 API는 관리자 키로 RLS를 건너뛰므로 API 안에서 권한을 직접 확인해야 함
-- ---------------------------------------------------------------------

alter table public.profiles         enable row level security;
alter table public.classes          enable row level security;
alter table public.class_schedules  enable row level security;
alter table public.class_members    enable row level security;
alter table public.parent_links     enable row level security;
alter table public.consents         enable row level security;
alter table public.lessons          enable row level security;
alter table public.plans            enable row level security;
alter table public.review_sessions  enable row level security;
alter table public.problems         enable row level security;
alter table public.review_messages  enable row level security;
alter table public.reflections      enable row level security;
alter table public.class_insights   enable row level security;
alter table public.weekly_reports   enable row level security;

-- profiles: 자기 / 선생님은 자기 반 학생 / 학부모는 자녀
create policy profiles_select on public.profiles for select to authenticated
  using (id = auth.uid() or public.is_teacher_of_student(id) or public.is_parent_of(id));

-- classes, class_schedules: 선생님은 자기 반, 학생은 소속 반
create policy classes_select on public.classes for select to authenticated
  using (teacher_id = auth.uid() or id = public.my_class_id());

create policy class_schedules_select on public.class_schedules for select to authenticated
  using (public.is_teacher_of_class(class_id) or class_id = public.my_class_id());

-- class_members: 선생님은 자기 반, 학생은 자기 행
create policy class_members_select on public.class_members for select to authenticated
  using (public.is_teacher_of_class(class_id) or student_id = auth.uid());

-- parent_links: 학생·학부모 모두 자기 행
create policy parent_links_select on public.parent_links for select to authenticated
  using (parent_id = auth.uid() or student_id = auth.uid());

-- consents: 학생은 자기에 대한 동의, 학부모는 자녀에 대한 동의 (쓰기는 서버 API)
create policy consents_select on public.consents for select to authenticated
  using (student_id = auth.uid() or user_id = auth.uid() or public.is_parent_of(student_id));

-- lessons: 선생님만. 자기 반 읽기·추가·수정, 추가·수정은 수업이 끝난 뒤에만
create policy lessons_select on public.lessons for select to authenticated
  using (public.is_teacher_of_class(class_id));
create policy lessons_insert on public.lessons for insert to authenticated
  with check (public.is_teacher_of_class(class_id) and ends_at <= now());
create policy lessons_update on public.lessons for update to authenticated
  using (public.is_teacher_of_class(class_id))
  with check (public.is_teacher_of_class(class_id) and ends_at <= now());

-- plans: 학생 자기 것 읽기·쓰기·삭제. 쓰기는 수업에 들어갈 수 있을 때만
create policy plans_select on public.plans for select to authenticated
  using (student_id = auth.uid());
create policy plans_insert on public.plans for insert to authenticated
  with check (student_id = auth.uid() and public.can_student_use_lesson(lesson_id));
create policy plans_update on public.plans for update to authenticated
  using (student_id = auth.uid())
  with check (student_id = auth.uid() and public.can_student_use_lesson(lesson_id));
create policy plans_delete on public.plans for delete to authenticated
  using (student_id = auth.uid());

-- review_sessions: 학생 자기 것 읽기·추가 (요약·종료 시각은 서버 API가 씀)
create policy review_sessions_select on public.review_sessions for select to authenticated
  using (student_id = auth.uid());
create policy review_sessions_insert on public.review_sessions for insert to authenticated
  with check (student_id = auth.uid() and public.can_student_use_lesson(lesson_id)
              and summary is null and stuck_concepts is null and ended_at is null);

-- review_messages: 학생 자기 것 읽기만 (쓰기는 서버 API). 선생님은 원문을 볼 수 없음
create policy review_messages_select on public.review_messages for select to authenticated
  using (public.is_my_session(session_id));

-- problems: 학생 자기 것 읽기·추가. 힌트 단계·풀이 여부는 서버 API만 바꿈
create policy problems_select on public.problems for select to authenticated
  using (public.is_my_session(session_id));
create policy problems_insert on public.problems for insert to authenticated
  with check (
    public.is_my_session(session_id)
    and hints_used = 0 and solution_viewed = false
    and exists (select 1 from public.review_sessions rs
                where rs.id = session_id and public.can_student_use_lesson(rs.lesson_id))
  );

-- reflections: 학생 자기 것 읽기·추가. 수정·삭제 정책 없음 = 수정·삭제 불가
create policy reflections_select on public.reflections for select to authenticated
  using (student_id = auth.uid());
create policy reflections_insert on public.reflections for insert to authenticated
  with check (student_id = auth.uid() and public.can_student_use_lesson(lesson_id));

-- class_insights: 선생님 자기 반 읽기 (쓰기는 예약 작업)
create policy class_insights_select on public.class_insights for select to authenticated
  using (exists (select 1 from public.lessons l
                 where l.id = lesson_id and public.is_teacher_of_class(l.class_id)));

-- weekly_reports: 학부모 자녀 것 읽기 (쓰기는 예약 작업)
create policy weekly_reports_select on public.weekly_reports for select to authenticated
  using (public.is_parent_of(student_id));

-- ---------------------------------------------------------------------
-- 7. 실행 권한 정리
-- ---------------------------------------------------------------------

-- 로그인하지 않은 사용자(anon)는 테이블·뷰·함수를 쓰지 못함
revoke all on all tables in schema public from anon;
revoke execute on all functions in schema public from anon, public;

grant select on public.lessons_for_students to authenticated;
grant execute on function
  public.my_role(), public.is_teacher_of_class(uuid), public.my_class_id(),
  public.is_teacher_of_student(uuid), public.is_parent_of(uuid),
  public.is_student_unlocked(uuid), public.can_student_use_lesson(uuid),
  public.is_my_session(uuid), public.get_reflection_points(uuid), public.get_my_access()
to authenticated;

-- ---------------------------------------------------------------------
-- 8. Storage: 문제 사진 (비공개 버킷). 학생은 자기 폴더({학생 id}/...)에만 올리고 읽음
-- ---------------------------------------------------------------------

insert into storage.buckets (id, name, public)
values ('problem-images', 'problem-images', false)
on conflict (id) do nothing;

create policy problem_images_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'problem-images' and (storage.foldername(name))[1] = auth.uid()::text);

create policy problem_images_select on storage.objects for select to authenticated
  using (bucket_id = 'problem-images' and (storage.foldername(name))[1] = auth.uid()::text);
