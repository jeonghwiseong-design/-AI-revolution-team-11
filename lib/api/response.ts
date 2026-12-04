// 서버 API 공통 응답 형식 (명세서 8장). 담당: 휘성
// 모든 API는 ok() 또는 fail() 중 하나로만 답합니다.
//   성공: { "ok": true, "data": { ... } }
//   실패: { "ok": false, "error": { "code": "LOCKED", "message": "학부모 동의 후 사용할 수 있어요" } }

import { NextResponse } from "next/server";

export const ERROR_STATUS = {
  UNAUTHORIZED: 401, // 로그인 안 됨
  FORBIDDEN: 403, // 역할이나 소속이 맞지 않음
  LOCKED: 403, // 학부모 동의 전, 수업이 아직 안 끝남, 회고 마감이 지남, 계획 전, 이미 끝낸 복습 (message에 이유)
  INVALID_CODE: 404, // 초대 코드·연결 코드가 없음
  ALREADY_LINKED: 409, // 이미 연결된 연결 코드이거나, 이미 자녀가 연결된 학부모
  INVALID_INPUT: 400, // 보낸 값이 빠졌거나 형식이 틀림, 또는 API 표에 적힌 조건을 어김
  HINT_LIMIT: 400, // 힌트 3단계를 넘김, 또는 힌트 3단계 전에 풀이 요청
  AI_ERROR: 502, // AI 호출 실패
  SERVER_ERROR: 500, // 그 밖의 서버 오류
  NOT_IMPLEMENTED: 501, // 뼈대 단계 전용: 아직 만들지 않은 API
} as const;

export type ErrorCode = keyof typeof ERROR_STATUS;

export type ApiResponse<T> =
  | { ok: true; data: T }
  | { ok: false; error: { code: ErrorCode; message: string } };

export function ok<T>(data: T) {
  return NextResponse.json<ApiResponse<T>>({ ok: true, data });
}

/** message는 화면에 그대로 보여 줄 한국어 문장으로 씁니다 */
export function fail(code: ErrorCode, message: string) {
  return NextResponse.json<ApiResponse<never>>({ ok: false, error: { code, message } }, { status: ERROR_STATUS[code] });
}

/** 뼈대 단계 표시. 기능을 만들면 이 줄을 지웁니다 */
export function notImplemented(featureId: string) {
  return fail("NOT_IMPLEMENTED", `${featureId} 기능은 아직 만들지 않았어요`);
}
