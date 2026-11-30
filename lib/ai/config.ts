// AI 설정 (명세서 3장·9장). 담당: 문기
// 모델 이름은 이 파일 한 곳에만 적습니다. 아직 미정입니다.

import "server-only";

export const AI_MODELS = {
  /** 학생과 바로 대화하는 기능 (AI-01~05) */
  chat: "", // TODO(문기): 모델 결정 후 입력
  /** 모아서 분석하는 기능 (AI-06~07) */
  analysis: "", // TODO(문기): 모델 결정 후 입력
};

/** true이면 AI를 부르지 않고 lib/ai/mock.ts의 가짜 답을 씀 */
export const isMockMode = process.env.AI_MOCK === "true";
