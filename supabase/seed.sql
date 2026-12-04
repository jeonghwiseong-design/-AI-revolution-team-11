-- =====================================================================
-- 개발용 가짜 데이터 (담당: 건호, 명세서 12장)
-- 먼저 scripts/create-test-users.mjs 로 테스트 계정 6개와 반(초대 코드 TESTAB)을 만든 뒤,
-- Supabase 대시보드 > SQL Editor 에서 이 파일을 실행합니다. 여러 번 실행해도 됩니다(수업 이후 데이터를 지우고 다시 만듦).
--
-- 만들어지는 것
--   반 1개: 고2 수학A (화·목 19:00~21:00). 반과 학생 3명이 3주 전에 만들어진 것으로 바꿈
--   학부모 연결: parent1-student1, parent2-student2 (1:1). student3 은 학부모 없음·동의 전(잠금 확인용)
--   동의: student1·student2 와 그 학부모는 완료
--   지난 2주의 화·목 수업 기록(시각 값은 트리거가 계산), 반 현황 생성 시각이 지난 수업의 class_insights
--   student1: 가장 최근 수업의 계획·복습·회고 완료, 선생님 코멘트 1개
--   지난 리포트 기간의 weekly_reports: student1(활동 있음), student2(활동 없음)
-- =====================================================================

do $$
declare
  v_teacher  uuid := (select id from auth.users where email = 'teacher1@ieum.test');
  v_s1       uuid := (select id from auth.users where email = 'student1@ieum.test');
  v_s2       uuid := (select id from auth.users where email = 'student2@ieum.test');
  v_s3       uuid := (select id from auth.users where email = 'student3@ieum.test');
  v_p1       uuid := (select id from auth.users where email = 'parent1@ieum.test');
  v_p2       uuid := (select id from auth.users where email = 'parent2@ieum.test');
  v_class    uuid := (select id from public.classes where invite_code = 'TESTAB');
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
  v_last     public.lessons;
  v_session  uuid;
  v_sun      date;
begin
  if v_teacher is null or v_s1 is null or v_s2 is null or v_s3 is null or v_p1 is null or v_p2 is null or v_class is null then
    raise exception '테스트 계정이나 반이 없습니다. 먼저 scripts/create-test-users.mjs 를 실행하세요.';
  end if;

  -- 기존 가짜 데이터 정리 (수업을 지우면 계획·복습·회고·코멘트·현황이 같이 지워짐)
  delete from public.lessons where class_id = v_class;
  delete from public.parent_links where student_id in (v_s1, v_s2, v_s3);
  delete from public.consents where student_id in (v_s1, v_s2, v_s3);
  delete from public.weekly_reports where student_id in (v_s1, v_s2, v_s3);

  -- 반과 학생이 3주 전부터 있었던 것으로 (학생은 반에 들어온 날 이후 수업만 볼 수 있음)
  update public.classes set created_at = now() - interval '21 days' where id = v_class;
  update public.class_members set created_at = now() - interval '21 days' where class_id = v_class;

  -- 학부모 연결 (1:1)
  insert into public.parent_links (parent_id, student_id) values (v_p1, v_s1), (v_p2, v_s2);

  -- 동의: student1·student2 와 그 학부모는 완료 (3주 전), student3 은 없음(잠금)
  insert into public.consents (user_id, student_id, type, agreed, created_at)
  select s, s, t, true, now() - interval '21 days'
  from unnest(array[v_s1, v_s2]) s, unnest(array['ai_notice', 'service', 'parent_report']) t;

  insert into public.consents (user_id, student_id, type, agreed, created_at) values
    (v_p1, v_s1, 'guardian', true, now() - interval '21 days'),
    (v_p1, v_s1, 'overseas_transfer', true, now() - interval '21 days'),
    (v_p1, v_s1, 'ai_improvement', false, now() - interval '21 days'),
    (v_p2, v_s2, 'guardian', true, now() - interval '21 days'),
    (v_p2, v_s2, 'overseas_transfer', true, now() - interval '21 days'),
    (v_p2, v_s2, 'ai_improvement', true, now() - interval '21 days');

  -- 지난 2주의 화·목 수업 기록 (오늘 수업은 제외). starts_at·ends_at·숙제 마감·회고 마감·현황 시각은 트리거가 계산
  for v_day in select d::date from generate_series(v_today - 14, v_today - 1, interval '1 day') d loop
    continue when extract(dow from v_day) not in (2, 4);
    v_i := v_i + 1;
    insert into public.lessons (class_id, lesson_date, topic, content, points, homework)
    values (
      v_class, v_day,
      v_topics[1 + (v_i - 1) % 4],
      v_topics[1 + (v_i - 1) % 4] || '의 개념을 설명하고 예제 3개를 풀었다. 부호 실수가 많아 다음 시간에 다시 확인할 예정.',
      string_to_array(v_points[1 + (v_i - 1) % 4], '|'),
      '쎈 p.' || (40 + v_i * 4) || '~' || (43 + v_i * 4)
    )
    returning * into v_last;
  end loop;

  -- student1: 가장 최근 수업의 계획·복습·회고 완료, 선생님 코멘트
  if v_last.id is not null then
    insert into public.plans (student_id, lesson_id, plan_date, task) values
      (v_s1, v_last.id, v_last.lesson_date, '숙제 앞 2쪽 풀기'),
      (v_s1, v_last.id, v_last.lesson_date + 1, '숙제 뒤 2쪽 풀기');

    insert into public.review_sessions (student_id, lesson_id, summary, stuck_concepts, ended_at)
    values (v_s1, v_last.id, '부호 처리에서 막혔지만 힌트 2단계 후 해결', array['부호 실수'], v_last.ends_at + interval '1 hour')
    returning id into v_session;

    insert into public.review_messages (session_id, sender, kind, content) values
      (v_session, 'ai', 'chat', '오늘 뭘 배웠어?'),
      (v_session, 'student', 'chat', '판별식으로 근의 개수를 구하는 법을 배웠어요.');

    insert into public.reflections (student_id, lesson_id, execution, confused_points, confused_note, understanding)
    values (v_s1, v_last.id, 'half', array[v_last.points[1]], '음수일 때 부호가 헷갈렸어요', 3);

    insert into public.teacher_comments (lesson_id, student_id, teacher_id, comment)
    values (v_last.id, v_s1, v_teacher, '부호 실수가 줄고 있어요. 다음 시간에 한 번 더 확인할게요.');
  end if;

  -- 반 현황 생성 시각이 지난 수업의 class_insights (가장 최근 수업만 활동 있음)
  insert into public.class_insights (lesson_id, has_activity, stuck_concepts, suggestion)
  select l.id,
         l.id = v_last.id,
         case when l.id = v_last.id then array['판별식 부호', '중근 조건'] else '{}' end,
         case when l.id = v_last.id then '다음 수업 시작 10분 동안 판별식 부호 문제를 다시 풀어 보세요.' end
  from public.lessons l
  where l.class_id = v_class and l.insight_at <= now();

  -- 지난 리포트 기간(지난주 일요일 21:00 ~ 최근 일요일 21:00)의 주간 리포트
  v_sun := v_today - extract(dow from v_today)::int;
  if public.kst(v_sun, time '21:00') > now() then
    v_sun := v_sun - 7;
  end if;
  insert into public.weekly_reports
    (student_id, week_start, period_start, period_end, has_activity, plan_rate, review_count, avg_understanding, ai_summary, comments)
  values
    (v_s1, v_sun - 6, public.kst(v_sun - 7, time '21:00'), public.kst(v_sun, time '21:00'), true, 50, 1, 3.0,
     '이번 주에는 판별식 단원을 복습했어요. 부호 처리에서 막혔지만 힌트를 보며 스스로 해결했어요. 계획의 절반을 실천했어요.',
     jsonb_build_array(jsonb_build_object('lesson_date', v_last.lesson_date, 'comment', '부호 실수가 줄고 있어요. 다음 시간에 한 번 더 확인할게요.'))),
    (v_s2, v_sun - 6, public.kst(v_sun - 7, time '21:00'), public.kst(v_sun, time '21:00'), false, null, 0, null, null, '[]'::jsonb);

  raise notice '가짜 데이터 완료: 반 1개, 수업 %개', v_i;
end;
$$;
