// 예약 작업 API 확인 (명세서 8장·10장). 담당: 휘성
// 예약 작업은 Supabase pg_cron이 10분마다 부릅니다(supabase/cron.sql, 담당: 문기).
// pg_cron은 Supabase Vault의 cron_secret 값으로 Authorization: Bearer <CRON_SECRET> 헤더를 붙여서 부릅니다.
// 개발 중에는 이 헤더를 붙여 직접 불러 확인합니다.

import "server-only";
import { timingSafeEqual } from "node:crypto";

export function isCronRequest(request: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  // 내부 처리: 비교 시간으로 비밀값을 알아낼 수 없게 timingSafeEqual로 비교. 길이가 다르면 timingSafeEqual이 오류를 내므로 먼저 거름
  const given = Buffer.from(request.headers.get("authorization") ?? "", "utf8");
  const expected = Buffer.from(`Bearer ${secret}`, "utf8");
  return given.length === expected.length && timingSafeEqual(given, expected);
}
