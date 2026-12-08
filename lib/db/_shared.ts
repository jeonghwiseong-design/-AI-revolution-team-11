// lib/db 함수끼리 같이 쓰는 도구. 담당: 건호. 화면은 이 파일을 직접 부르지 않고 @/lib/db 함수만 부릅니다.
// 오류 약속 (통일 명세서 8장 lib/db): 실패하면 화면에 그대로 보여 줄 한국어 문장을 message에 담은 Error를 던집니다.

import { createClient } from "@/lib/supabase/client";

export type DbClient = ReturnType<typeof createClient>;

/** 로그인한 내 id. 로그인 전이면 오류 */
export async function getMyId(supabase: DbClient): Promise<string> {
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) throw new Error("로그인이 필요해요");
  return data.user.id;
}

/**
 * Supabase 오류를 화면용 Error로 바꿉니다.
 * DB 트리거가 raise exception으로 낸 오류(코드 P0001)는 이미 한국어 문장이라 그대로 쓰고, 나머지는 fallback 문장을 씁니다.
 * 원래 오류는 cause에 남겨 개발자 도구에서 볼 수 있게 합니다.
 */
export function toError(error: { code?: string; message: string } | null | undefined, fallback: string): Error {
  const message = error?.code === "P0001" ? error.message : fallback;
  return new Error(message, { cause: error ?? undefined });
}
