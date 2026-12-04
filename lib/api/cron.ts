// 예약 작업 API 확인 (명세서 8장·10장). 담당: 휘성
// 예약 작업은 Supabase pg_cron이 10분마다 부릅니다(supabase/cron.sql, 담당: 문기).
// pg_cron은 Supabase Vault의 cron_secret 값으로 Authorization: Bearer <CRON_SECRET> 헤더를 붙여서 부릅니다.
// 개발 중에는 이 헤더를 붙여 직접 불러 확인합니다.

import "server-only";

export function isCronRequest(request: Request): boolean {
  const secret = process.env.CRON_SECRET;
  return Boolean(secret) && request.headers.get("authorization") === `Bearer ${secret}`;
}
