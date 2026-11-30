-- =====================================================================
-- 개발용 가짜 데이터 (담당: 건호)
-- 먼저 scripts/create-test-users.mjs 로 테스트 계정 6개를 만든 뒤,
-- Supabase 대시보드 > SQL Editor 에서 이 파일을 실행합니다. 여러 번 실행해도 됩니다(기존 가짜 데이터를 지우고 다시 만듦).
--
-- 만들어지는 것
--   반 1개: 중2 수학A (화·목 19:00~21:00), 초대 코드 TESTAB
--   학생 3명 반 참여. student1·student2 는 동의 완료, student3 은 동의 전(잠금 확인용)
--   학부모 연결: parent1-student1, parent2-student2
--   지난 2주의 화·목 수업 기록. student1 은 가장 최근 수업의 계획·복습·회고까지 완료
-- =====================================================================

do $$
declare
  v_teacher  uuid := (select id from auth.users where email = 'teacher1@ieum.test');
  v_s1       uuid := (select id from auth.users where email = 'student1@ieum.test');
  v_s2       uuid := (select id from auth.users where email = 'student2@ieum.test');
  v_s3       uuid := (select id from auth.users where email = 'student3@ieum.test');
  v_p1       uuid := (select id from auth.users where email = 'parent1@ieum.test');
  v_p2       uuid := (select id from auth.users where email = 'parent2@ieum.test');
  v_class    uuid;
  v_today    date := (now() at time zone 'Asia/Seoul')::date;
  v_day      date;
  v_topics   text[] := array['이차방정식의 판별식', '근과 계수의 관계', '이차함수의 그래프', '이차함수의 최댓값·최솟값'];
  v_points   text[] := array[  -- 수업별 강조 포인트를 '|'로 구분
    '판별식 부호 실수 주의|중근 조건',
    '두 근의 합과 곱|부호 실수 주의',
    '꼭짓점 구하기|평행이동',
    '범위가 있을 때 최댓값|꼭짓점 위치 확인'
  ];
  v_i        int := 0;
  v_last     uuid;
  v_session  uuid;
begin
  if v_teacher is null or v_s1 is null or v_s2 is null or v_s3 is null or v_p1 is null or v_p2 is null then
    raise exception '테스트 계정이 없습니다. 먼저 scripts/create-test-users.mjs 를 실행하세요.';
  end if;

  -- 기존 가짜 데이터 정리 (반을 지우면 수업·계획·복습·회고·현황이 같이 지워짐)
  delete from public.classes where invite_code = 'TESTAB';
  delete from public.parent_links where student_id in (v_s1, v_s2, v_s3);
  delete from public.consents where student_id in (v_s1, v_s2, v_s3);
  delete from public.weekly_reports where student_id in (v_s1, v_s2, v_s3);

  -- 반, 시간표, 반 구성원 (반은 3주 전에 만든 것으로)
  insert into public.classes (teacher_id, name, grade, invite_code, created_at)
  values (v_teacher, '중2 수학A', '중2', 'TESTAB', now() - interval '21 days')
  returning id into v_class;

  insert into public.class_schedules (class_id, weekday, start_time, end_time) values
    (v_class, 2, '19:00', '21:00'),
    (v_class, 4, '19:00', '21:00');

  insert into public.class_members (class_id, student_id) values
    (v_class, v_s1), (v_class, v_s2), (v_class, v_s3);

  -- 학부모 연결
  insert into public.parent_links (parent_id, student_id) values (v_p1, v_s1), (v_p2, v_s2);

  -- 동의: student1·student2 는 완료, student3 은 없음(잠금)
  insert into public.consents (user_id, student_id, type, agreed)
  select s, s, t, true
  from unnest(array[v_s1, v_s2]) s, unnest(array['ai_notice', 'service', 'parent_report']) t;

  insert into public.consents (user_id, student_id, type, agreed) values
    (v_p1, v_s1, 'guardian', true), (v_p1, v_s1, 'overseas_transfer', true), (v_p1, v_s1, 'ai_improvement', false),
    (v_p2, v_s2, 'guardian', true), (v_p2, v_s2, 'overseas_transfer', true), (v_p2, v_s2, 'ai_improvement', true);

  -- 지난 2주의 화·목 수업 기록 (오늘 수업은 제외)
  for v_day in select d::date from generate_series(v_today - 14, v_today - 1, interval '1 day') d loop
    continue when extract(dow from v_day) not in (2, 4);
    v_i := v_i + 1;
    insert into public.lessons (class_id, lesson_date, starts_at, ends_at, topic, content, points, homework, homework_due)
    values (
      v_class, v_day,
      (v_day + time '19:00') at time zone 'Asia/Seoul',
      (v_day + time '21:00') at time zone 'Asia/Seoul',
      v_topics[1 + (v_i - 1) % 4],
      v_topics[1 + (v_i - 1) % 4] || '의 개념을 설명하고 예제 3개를 풀었다. 부호 실수가 많아 다음 시간에 다시 확인할 예정.',
      string_to_array(v_points[1 + (v_i - 1) % 4], '|'),
      '쎈 p.' || (40 + v_i * 4) || '~' || (43 + v_i * 4),
      v_day + 2
    )
    returning id into v_last;
  end loop;

  -- student1: 가장 최근 수업의 계획·복습·회고 완료
  if v_last is not null then
    insert into public.plans (student_id, lesson_id, plan_date, task) values
      (v_s1, v_last, v_today, '숙제 앞 2쪽 풀기'),
      (v_s1, v_last, v_today + 1, '숙제 뒤 2쪽 풀기');

    insert into public.review_sessions (student_id, lesson_id, summary, stuck_concepts, ended_at)
    values (v_s1, v_last, '부호 처리에서 막혔지만 힌트 2단계 후 해결', array['부호 실수'], now() - interval '1 hour')
    returning id into v_session;

    insert into public.review_messages (session_id, sender, kind, content) values
      (v_session, 'ai', 'chat', '오늘 뭘 배웠어?'),
      (v_session, 'student', 'chat', '판별식으로 근의 개수를 구하는 법을 배웠어요.');

    insert into public.reflections (student_id, lesson_id, execution, confused_points, confused_note, understanding)
    values (v_s1, v_last, 'half', array['판별식 부호 실수 주의'], '음수일 때 부호가 헷갈렸어요', 3);
  end if;

  raise notice '가짜 데이터 완료: 반 1개, 수업 %개', v_i;
end;
$$;
