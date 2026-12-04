-- =====================================================================
-- 예약 작업 등록 (명세서 10장, 11장 배포 절차 7번). 담당: 문기
-- Supabase pg_cron이 pg_net으로 배포된 서버 API를 부릅니다. (Vercel Cron은 무료 요금제에서 하루 1번·최대 59분 오차라 쓰지 않음)
--
-- 실행 전에 휘성이 Supabase 대시보드 > Vault 에 두 값을 넣어 둡니다 (이 파일에는 값을 적지 않음)
--   app_url     : 배포 주소 (예: https://ieum.vercel.app, 끝에 / 없이)
--   cron_secret : Vercel 환경 변수 CRON_SECRET 과 같은 값
-- 실행: Supabase SQL Editor 에 이 파일 전체를 붙여 넣고 Run. 같은 이름으로 다시 실행하면 덮어씁니다.
-- 확인: select * from cron.job_run_details order by start_time desc limit 10;
-- 시각은 UTC 로 적습니다. 한국 시간 = UTC + 9시간
-- =====================================================================

create extension if not exists pg_cron;
create extension if not exists pg_net;

-- 반 현황: 10분마다 (반 현황 생성 시각이 된 수업이 있으면 처리)
select cron.schedule(
  'ieum-insights',
  '*/10 * * * *',
  $$
  select net.http_get(
    url := (select decrypted_secret from vault.decrypted_secrets where name = 'app_url') || '/api/cron/insights',
    headers := jsonb_build_object(
      'Authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'cron_secret')
    ),
    timeout_milliseconds := 60000
  );
  $$
);

-- 주간 리포트: 일요일 21:00~23:50 (한국 시간) 10분마다 = UTC 일요일 12:00~14:50
select cron.schedule(
  'ieum-weekly',
  '*/10 12-14 * * 0',
  $$
  select net.http_get(
    url := (select decrypted_secret from vault.decrypted_secrets where name = 'app_url') || '/api/cron/weekly',
    headers := jsonb_build_object(
      'Authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'cron_secret')
    ),
    timeout_milliseconds := 60000
  );
  $$
);
