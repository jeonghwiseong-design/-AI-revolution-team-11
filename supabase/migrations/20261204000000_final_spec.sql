-- =====================================================================
-- 이음 DB: 명세서 최종본(2026.12.04) 반영
-- 기준: 아키텍처·통일 명세서 6장(테이블·값 제약·DB 함수), 7장(RLS), 10장(시간 규칙)
-- 담당: 건호. 20261201000000_init.sql 다음에 실행합니다. (Supabase SQL Editor에 전체를 붙여 넣고 Run)
--
-- 바뀌는 것
--   - classes.grade 삭제 (과목·학년은 수학·고2 고정, lib/ai/config.ts 상수)
--   - parent_links 1:1
--   - lessons: content 빈 값 허용, 길이 제한, reflect_deadline·insight_at 추가, 시각 값은 트리거가 계산
--   - plans·reflections·review_sessions·problems 쓰기 조건을 student_can_write() 하나로 통일
--   - teacher_comments 테이블 추가 (15개)
--   - class_insights는 AI 결과만, weekly_reports에 기간·활동 여부·코멘트 복사본 추가
--   - 학생 가입 때 초대 코드로 반 참여까지 한 번에 (가입 트리거)
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. 테이블 변경
-- ---------------------------------------------------------------------

-- classes: 학년 칸 삭제, 초대 코드 형식
alter table public.classes drop column grade;
alter table public.classes
  add constraint classes_invite_code_format check (invite_code ~ '^[A-Z0-9]{6}$');

-- profiles: 연결 코드 형식
alter table public.profiles
  add constraint profiles_link_code_format check (link_code is null or link_code ~ '^[A-Z0-9]{6}$');

-- parent_links: 학부모 1명–학생 1명 (한 번 쓴 연결 코드는 다시 못 씀)
alter table public.parent_links
  add constraint parent_links_one_parent unique (parent_id),
  add constraint parent_links_one_student unique (student_id);

-- lessons: 수업 내용은 빈 값 가능, 길이 제한, 마감·현황 시각 추가
alter table public.lessons drop constraint lessons_homework_pair;
alter table public.lessons alter column content drop not null;
alter table public.lessons drop constraint if exists lessons_content_check;
alter table public.lessons drop constraint if exists lessons_topic_check;
alter table public.lessons
  add constraint lessons_content_length check (content is null or char_length(content) <= 300),
  add constraint lessons_topic_length check (char_length(topic) between 1 and 40),
  add constraint lessons_homework_due_pair check ((homework is null) = (homework_due is null)),
  add column reflect_deadline timestamptz,
  add column insight_at timestamptz;

-- reflections: '숙제 없음' 수업은 실행 정도가 빈 값, 짧은 글 100자
alter table public.reflections alter column execution drop not null;
alter table public.reflections
  add constraint reflections_note_length check (confused_note is null or char_length(confused_note) <= 100);

-- class_insights: AI 결과만 저장 (T2-01·03 숫자는 get_lesson_overview로 화면을 열 때 계산)
alter table public.class_insights
  drop column plan_rate,
  drop column review_count,
  drop column avg_understanding,
  drop column student_status,
  add column has_activity boolean not null default false;

-- weekly_reports: 리포트 기간, 활동 여부, 선생님 코멘트 복사본
alter table public.weekly_reports
  add column period_start timestamptz,
  add column period_end timestamptz,
  add column has_activity boolean not null default false,
  add column comments jsonb not null default '[]'::jsonb;  -- [{ lesson_date, comment }]

-- 선생님 코멘트 (T2-05). 학생·수업마다 1개, 고칠 수 있음
create table public.teacher_comments (
  id          uuid primary key default gen_random_uuid(),
  lesson_id   uuid not null references public.lessons (id) on delete cascade,
  student_id  uuid not null references public.profiles (id) on delete cascade,
  teacher_id  uuid not null references public.profiles (id) on delete cascade,
  comment     text not null check (char_length(comment) between 1 and 300),
  updated_at  timestamptz not null default now(),
  created_at  timestamptz not null default now(),
  constraint teacher_comments_unique unique (lesson_id, student_id)
);
create index on public.teacher_comments (student_id, updated_at);

-- 문제 사진: jpg·png, 10MB 이하
update storage.buckets
set file_size_limit = 10485760, allowed_mime_types = array['image/jpeg', 'image/png']
where id = 'problem-images';

-- ---------------------------------------------------------------------
-- 2. 시간 계산 (명세서 10장). lib/utils/time.ts의 getLessonTimes()와 결과가 같아야 함
-- ---------------------------------------------------------------------

-- 한국 날짜 + 한국 시각 → timestamptz
create or replace function public.kst(p_day date, p_time time)
returns timestamptz language sql immutable set search_path = '' as $$
  select (p_day + p_time) at time zone 'Asia/Seoul';
$$;

-- 수업 1회의 시각들
--   starts_at, ends_at: 그 날 시간표
--   next_lesson_date: 같은 반 시간표에서 바로 다음 수업 날 (= 숙제 마감일)
--   reflect_deadline: 다음 수업 전날 21:30. 전날이 이 수업 당일(연속 요일)이면 다음 수업 시작 3시간 30분 전
--   insight_at:       다음 수업 전날 22:00. 연속 요일이면 다음 수업 시작 3시간 전
create or replace function public.lesson_times(p_class_id uuid, p_lesson_date date)
returns table (
  starts_at timestamptz,
  ends_at timestamptz,
  next_lesson_date date,
  reflect_deadline timestamptz,
  insight_at timestamptz
)
language plpgsql stable set search_path = '' as $$
declare
  v_this public.class_schedules;
  v_next public.class_schedules;
  v_next_date date;
  v_next_start timestamptz;
begin
  select * into v_this from public.class_schedules s
  where s.class_id = p_class_id and s.weekday = extract(dow from p_lesson_date)::int;
  if not found then
    raise exception '그 날은 이 반의 수업 요일이 아니에요';
  end if;

  for i in 1..7 loop
    select * into v_next from public.class_schedules s
    where s.class_id = p_class_id and s.weekday = extract(dow from p_lesson_date + i)::int;
    if found then
      v_next_date := p_lesson_date + i;
      exit;
    end if;
  end loop;

  v_next_start := public.kst(v_next_date, v_next.start_time);
  starts_at := public.kst(p_lesson_date, v_this.start_time);
  ends_at := public.kst(p_lesson_date, v_this.end_time);
  next_lesson_date := v_next_date;
  if v_next_date - 1 = p_lesson_date then
    insight_at := v_next_start - interval '3 hours';
    reflect_deadline := v_next_start - interval '3 hours 30 minutes';
  else
    insight_at := public.kst(v_next_date - 1, time '22:00');
    reflect_deadline := public.kst(v_next_date - 1, time '21:30');
  end if;
  return next;
end;
$$;

-- lessons 저장 때 시각 값 계산·검사. 화면이 보낸 시각 값은 덮어씀
create or replace function public.lessons_fill_times()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  t record;
  v_class_day date;
begin
  if tg_op = 'UPDATE' and (new.class_id <> old.class_id or new.lesson_date <> old.lesson_date) then
    raise exception '수업의 반·날짜는 바꿀 수 없어요';
  end if;

  select (c.created_at at time zone 'Asia/Seoul')::date into v_class_day
  from public.classes c where c.id = new.class_id;
  if new.lesson_date < v_class_day then
    raise exception '반을 만들기 전 날짜의 수업은 기록할 수 없어요';
  end if;

  select * into t from public.lesson_times(new.class_id, new.lesson_date);
  new.starts_at := t.starts_at;
  new.ends_at := t.ends_at;
  new.reflect_deadline := t.reflect_deadline;
  new.insight_at := t.insight_at;
  new.homework_due := case when new.homework is null then null else t.next_lesson_date end;

  if auth.uid() is not null and now() < new.ends_at then
    raise exception '수업이 끝난 뒤에 기록할 수 있어요';
  end if;
  if exists (select 1 from unnest(new.points) p where char_length(p) not between 1 and 20) then
    raise exception '강조 포인트는 태그마다 1~20자예요';
  end if;
  if tg_op = 'INSERT' and auth.uid() is not null then
    new.created_at := now();
  end if;
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists lessons_touch_updated_at on public.lessons;
create trigger lessons_fill_times
  before insert or update on public.lessons
  for each row execute function public.lessons_fill_times();

-- 이미 있는 수업에 새 칸 채우기 (트리거가 계산)
update public.lessons set topic = topic;

alter table public.lessons
  alter column reflect_deadline set not null,
  alter column insight_at set not null;

-- ---------------------------------------------------------------------
-- 3. 권한 확인 함수
-- ---------------------------------------------------------------------

-- 학생이 이 수업의 대상 학생인가 (T2): 수업 날짜 이전(당일 포함)에 반에 들어왔고,
-- 반 현황 생성 시각 전에 학부모 guardian 동의를 마침
create or replace function public.is_target_student(p_lesson_id uuid, p_student_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
    from public.lessons l
    join public.class_members cm on cm.class_id = l.class_id and cm.student_id = p_student_id
    where l.id = p_lesson_id
      and (cm.created_at at time zone 'Asia/Seoul')::date <= l.lesson_date
      and exists (
        select 1 from public.consents c
        where c.student_id = p_student_id and c.type = 'guardian' and c.agreed
          and c.created_at < l.insight_at
      )
  );
$$;

-- 학생(auth.uid())이 이 수업에 쓸 수 있는가. 쓸 수 있으면 null, 아니면 이유 코드
--   step: 'plan' | 'review' | 'reflect'
--   이유 코드: NOT_MEMBER(→ FORBIDDEN), 나머지는 LOCKED
create or replace function public.student_can_write(p_lesson_id uuid, p_step text)
returns text language plpgsql stable security definer set search_path = '' as $$
declare
  v_me uuid := auth.uid();
  l public.lessons;
  v_joined date;
  v_session public.review_sessions;
begin
  select * into l from public.lessons where id = p_lesson_id;
  if not found then return 'NOT_MEMBER'; end if;

  select (cm.created_at at time zone 'Asia/Seoul')::date into v_joined
  from public.class_members cm where cm.student_id = v_me and cm.class_id = l.class_id;
  if v_joined is null or l.lesson_date < v_joined then return 'NOT_MEMBER'; end if;

  if not public.is_student_unlocked(v_me) then return 'NOT_UNLOCKED'; end if;
  if now() < l.ends_at then return 'NOT_ENDED'; end if;
  if now() >= l.reflect_deadline then return 'DEADLINE_PASSED'; end if;

  select * into v_session from public.review_sessions
  where student_id = v_me and lesson_id = p_lesson_id;

  if p_step = 'plan' then
    if l.homework is null then return 'NO_HOMEWORK'; end if;
    if exists (select 1 from public.plans where student_id = v_me and lesson_id = p_lesson_id) then
      return 'PLAN_EXISTS';
    end if;
  elsif p_step = 'review' then
    if l.homework is not null
       and not exists (select 1 from public.plans where student_id = v_me and lesson_id = p_lesson_id) then
      return 'NO_PLAN';
    end if;
    if v_session.ended_at is not null then return 'REVIEW_ENDED'; end if;
  elsif p_step = 'reflect' then
    if v_session.ended_at is null then return 'REVIEW_NOT_ENDED'; end if;
    if exists (select 1 from public.reflections where student_id = v_me and lesson_id = p_lesson_id) then
      return 'ALREADY_REFLECTED';
    end if;
  else
    raise exception 'step은 plan, review, reflect 중 하나예요';
  end if;
  return null;
end;
$$;

-- ---------------------------------------------------------------------
-- 4. 쓰기 검사 트리거
--    학생은 RLS 때문에 lessons를 직접 읽지 못하므로, 트리거 함수는 security definer로 실행
-- ---------------------------------------------------------------------

-- 사용자가 넣는 행의 created_at은 DB 시각으로 (리포트 기간 판단에 쓰므로). 가짜 데이터(SQL Editor)는 그대로 둠
create or replace function public.force_created_at()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is not null then
    new.created_at := now();
  end if;
  return new;
end;
$$;

create trigger plans_force_created_at before insert on public.plans
  for each row execute function public.force_created_at();
create trigger reflections_force_created_at before insert on public.reflections
  for each row execute function public.force_created_at();
create trigger review_sessions_force_created_at before insert on public.review_sessions
  for each row execute function public.force_created_at();
create trigger problems_force_created_at before insert on public.problems
  for each row execute function public.force_created_at();

-- plans: 계획 기간 안의 날짜만 (계획 세우는 날 ~ 다음 수업 전날, 전날이 지났으면 그날 하루)
create or replace function public.plans_check_period()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_today date := (now() at time zone 'Asia/Seoul')::date;
  v_due date;
  v_to date;
begin
  if auth.uid() is null then return new; end if;  -- 가짜 데이터
  select homework_due into v_due from public.lessons where id = new.lesson_id;
  v_to := greatest(v_today, v_due - 1);
  if new.plan_date < v_today or new.plan_date > v_to then
    raise exception '계획 날짜는 %부터 %까지만 고를 수 있어요', v_today, v_to;
  end if;
  return new;
end;
$$;

create trigger plans_check_period before insert on public.plans
  for each row execute function public.plans_check_period();

-- reflections: 숙제가 있으면 실행 정도 필수, 없으면 빈 값. 헷갈린 곳은 그 수업 강조 포인트 안에서만
create or replace function public.reflections_check()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  l public.lessons;
begin
  select * into l from public.lessons where id = new.lesson_id;
  if (l.homework is null) <> (new.execution is null) then
    raise exception '숙제가 있는 수업만 실행 정도를 고르고, 숙제 없는 수업은 비워 둬요';
  end if;
  if not (new.confused_points <@ l.points) then
    raise exception '헷갈린 곳은 그 수업의 강조 포인트에서만 고를 수 있어요';
  end if;
  return new;
end;
$$;

create trigger reflections_check before insert on public.reflections
  for each row execute function public.reflections_check();

-- teacher_comments: 쓴 선생님·저장 시각은 DB가 채움
create or replace function public.teacher_comments_fill()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is not null then
    new.teacher_id := auth.uid();
    if tg_op = 'INSERT' then new.created_at := now(); end if;
  end if;
  new.updated_at := now();
  return new;
end;
$$;

create trigger teacher_comments_fill
  before insert or update on public.teacher_comments
  for each row execute function public.teacher_comments_fill();

-- ---------------------------------------------------------------------
-- 5. RLS 정책 교체 (명세서 7장)
-- ---------------------------------------------------------------------

drop policy plans_insert on public.plans;
drop policy plans_update on public.plans;
drop policy plans_delete on public.plans;
create policy plans_insert on public.plans for insert to authenticated
  with check (student_id = auth.uid() and public.student_can_write(lesson_id, 'plan') is null);

drop policy review_sessions_insert on public.review_sessions;
create policy review_sessions_insert on public.review_sessions for insert to authenticated
  with check (student_id = auth.uid() and public.student_can_write(lesson_id, 'review') is null
              and summary is null and stuck_concepts is null and ended_at is null);

drop policy problems_insert on public.problems;
create policy problems_insert on public.problems for insert to authenticated
  with check (
    public.is_my_session(session_id)
    and hints_used = 0 and solution_viewed = false
    and exists (select 1 from public.review_sessions rs
                where rs.id = session_id and public.student_can_write(rs.lesson_id, 'review') is null)
  );

drop policy reflections_insert on public.reflections;
create policy reflections_insert on public.reflections for insert to authenticated
  with check (student_id = auth.uid() and public.student_can_write(lesson_id, 'reflect') is null);

alter table public.teacher_comments enable row level security;
create policy teacher_comments_select on public.teacher_comments for select to authenticated
  using (exists (select 1 from public.lessons l where l.id = lesson_id and public.is_teacher_of_class(l.class_id)));
create policy teacher_comments_insert on public.teacher_comments for insert to authenticated
  with check (exists (select 1 from public.lessons l where l.id = lesson_id and public.is_teacher_of_class(l.class_id))
              and public.is_teacher_of_student(student_id));
create policy teacher_comments_update on public.teacher_comments for update to authenticated
  using (exists (select 1 from public.lessons l where l.id = lesson_id and public.is_teacher_of_class(l.class_id)))
  with check (exists (select 1 from public.lessons l where l.id = lesson_id and public.is_teacher_of_class(l.class_id))
              and public.is_teacher_of_student(student_id));

drop function public.can_student_use_lesson(uuid);

-- ---------------------------------------------------------------------
-- 6. 학생용 뷰: 반에 들어온 날(한국 날짜, 당일 포함) 이후 수업만, 회고 마감 시각 포함
-- ---------------------------------------------------------------------

drop view public.lessons_for_students;
create view public.lessons_for_students
with (security_barrier = true)
as
  select l.id, l.class_id, l.lesson_date, l.starts_at, l.ends_at, l.topic, l.homework, l.homework_due,
         l.reflect_deadline, l.updated_at
  from public.lessons l
  join public.class_members cm on cm.class_id = l.class_id and cm.student_id = auth.uid()
  where l.lesson_date >= (cm.created_at at time zone 'Asia/Seoul')::date;

-- ---------------------------------------------------------------------
-- 7. 선생님용 조회 함수 (T2). 그 반 선생님에게만 돌려줌
-- ---------------------------------------------------------------------

-- T2-01 수업 요약 + T2-03 학생별 현황 (대상 학생만). 값이 없으면 null('–')
create or replace function public.get_lesson_overview(p_lesson_id uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  l public.lessons;
  v_students jsonb;
begin
  select * into l from public.lessons where id = p_lesson_id;
  if not found or not public.is_teacher_of_class(l.class_id) then
    return null;
  end if;

  select coalesce(jsonb_agg(s order by s ->> 'name'), '[]'::jsonb) into v_students
  from (
    select jsonb_build_object(
      'student_id', p.id,
      'name', p.name,
      'planned', exists (select 1 from public.plans x where x.student_id = p.id and x.lesson_id = l.id),
      'reviewed', exists (select 1 from public.review_sessions x
                          where x.student_id = p.id and x.lesson_id = l.id and x.ended_at is not null),
      'reflected', r.id is not null,
      'plan_rate', case r.execution when 'done' then 100 when 'half' then 50 when 'none' then 0 end,
      'understanding', r.understanding
    ) as s
    from public.class_members cm
    join public.profiles p on p.id = cm.student_id
    left join public.reflections r on r.student_id = p.id and r.lesson_id = l.id
    where cm.class_id = l.class_id and public.is_target_student(l.id, p.id)
  ) t;

  return jsonb_build_object(
    'target_count', jsonb_array_length(v_students),
    'review_count', (select count(*) from jsonb_array_elements(v_students) e where (e ->> 'reviewed')::boolean),
    'plan_rate', (select round(avg((e ->> 'plan_rate')::numeric)) from jsonb_array_elements(v_students) e),
    'avg_understanding', (select round(avg((e ->> 'understanding')::numeric), 1) from jsonb_array_elements(v_students) e),
    'students', v_students
  );
end;
$$;

-- T2-03 학생 팝업: 그 학생의 계획과 회고 내용. 대화 원문은 주지 않음
create or replace function public.get_student_lesson_detail(p_lesson_id uuid, p_student_id uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  l public.lessons;
begin
  select * into l from public.lessons where id = p_lesson_id;
  if not found or not public.is_teacher_of_class(l.class_id) or not public.is_teacher_of_student(p_student_id) then
    return null;
  end if;
  return jsonb_build_object(
    'plans', coalesce((select jsonb_agg(jsonb_build_object('plan_date', x.plan_date, 'task', x.task) order by x.plan_date)
                       from public.plans x where x.student_id = p_student_id and x.lesson_id = p_lesson_id), '[]'::jsonb),
    'reflection', (select jsonb_build_object('execution', r.execution, 'confused_points', r.confused_points,
                                             'confused_note', r.confused_note, 'understanding', r.understanding)
                   from public.reflections r where r.student_id = p_student_id and r.lesson_id = p_lesson_id)
  );
end;
$$;

-- ---------------------------------------------------------------------
-- 8. 가입 트리거: 학생은 초대 코드로 반 참여까지 한 번에 (COM-01·04)
--    가입 화면: supabase.auth.signUp({ options: { data: { role, name, invite_code } } })
--    초대 코드가 없거나 틀리면 오류를 내서 계정 만들기 자체가 취소됨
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
  v_invite text := upper(trim(coalesce(new.raw_user_meta_data ->> 'invite_code', '')));
  v_class uuid;
  v_code text;
begin
  if v_role is null or v_role not in ('teacher', 'student', 'parent') then
    raise exception '가입 정보에 역할(role)이 없거나 올바르지 않습니다';
  end if;

  if v_role = 'student' then
    select id into v_class from public.classes where invite_code = v_invite;
    if v_class is null then
      raise exception '없는 초대 코드예요';
    end if;
    loop
      v_code := public.generate_code();
      exit when not exists (select 1 from public.profiles where link_code = v_code);
    end loop;
  end if;

  insert into public.profiles (id, role, name, link_code)
  values (new.id, v_role, v_name, v_code);

  if v_role = 'student' then
    insert into public.class_members (class_id, student_id) values (v_class, new.id);
  end if;
  return new;
end;
$$;

-- ---------------------------------------------------------------------
-- 9. 실행 권한
-- ---------------------------------------------------------------------

revoke execute on all functions in schema public from anon, public;
grant select on public.lessons_for_students to authenticated;
grant execute on function
  public.kst(date, time), public.lesson_times(uuid, date), public.is_target_student(uuid, uuid),
  public.student_can_write(uuid, text), public.get_lesson_overview(uuid),
  public.get_student_lesson_detail(uuid, uuid)
to authenticated;
