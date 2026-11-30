// 예약 작업 API 확인 (명세서 8장·10장). 담당: 휘성
// Vercel Cron은 CRON_SECRET 환경 변수가 있으면 Authorization: Bearer <CRON_SECRET> 헤더를 붙여서 부릅니다.

import "server-only";

export function isCronRequest(request: Request): boolean {
  const secret = process.env.CRON_SECRET;
  return Boolean(secret) && request.headers.get("authorization") === `Bearer ${secret}`;
}
