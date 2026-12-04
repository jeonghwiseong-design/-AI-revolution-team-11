// AI 설정 (명세서 3장·9장). 담당: 문기
// AI는 Anthropic Claude로 정했습니다. 기능별 세부 모델(버전)은 개발하면서 정하고, 이 파일 한 곳에만 적습니다.
// 호출에는 @anthropic-ai/sdk 를 씁니다(명세서 3장에 정해진 라이브러리). 실제 호출을 만들 때 설치합니다: npm install @anthropic-ai/sdk
// API 키: process.env.ANTHROPIC_API_KEY (서버에서만)

import "server-only";

export const AI_MODELS = {
  /** 학생과 바로 대화하는 기능 (AI-01~05) */
  chat: "", // TODO(문기): Claude 세부 모델 이름 입력
  /** 모아서 분석하는 기능 (AI-06~07) */
  analysis: "", // TODO(문기): Claude 세부 모델 이름 입력
};

/** 과목·학년은 고정 (기능 명세서 0장). DB에 저장하지 않고 프롬프트에만 넣음 */
export const SUBJECT = "수학";
export const GRADE = "고2";

/** true이면 AI를 부르지 않고 lib/ai/mock.ts의 가짜 답을 씀 */
export const isMockMode = process.env.AI_MOCK === "true";
