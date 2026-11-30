// AI 가짜 답 (명세서 9장). 담당: 문기
// AI_MOCK=true이면 실제 AI 대신 이 답을 돌려줍니다. 모델이 정해지기 전에도 화면·API를 만들 수 있게 하기 위함입니다.
// 모양은 lib/ai/types.ts와 반드시 같아야 합니다.

import type * as T from "@/lib/ai/types";

export const mock = {
  planQuestion: (i: T.PlanQuestionInput): T.PlanQuestionOutput => ({
    question: `${i.topic} 숙제(${i.homework ?? "없음"}), 언제 얼마나 할까?`,
    options: ["오늘 전부 하기", "오늘 절반, 내일 절반", "내일 한 번에 하기"],
  }),
  reviewReply: (i: T.ReviewReplyInput): T.ReviewReplyOutput => ({
    reply: i.message ? "좋아! 그중에 가장 헷갈렸던 부분은 어디였어?" : "오늘 뭘 배웠어?",
  }),
  nextHint: (i: T.NextHintInput): T.NextHintOutput => ({
    hint: `[가짜 힌트 ${i.level}단계] 먼저 문제에서 주어진 조건을 식으로 써 보자.`,
  }),
  fullSolution: (i: T.FullSolutionInput): T.FullSolutionOutput => ({
    solution: `[가짜 풀이 · ${i.lesson.topic}] 1) 조건을 식으로 쓴다. 2) 계산한다. 3) 결과를 확인한다.`,
  }),
  summarizeReview: (i: T.SummarizeReviewInput): T.SummarizeReviewOutput => ({
    summary: `[가짜 요약] ${i.topic} 복습, 문제 ${i.problems.length}개`,
    stuck_concepts: ["부호 실수"],
  }),
  analyzeClass: (i: T.AnalyzeClassInput): T.AnalyzeClassOutput => ({
    stuck_concepts: ["판별식 부호", "중근 조건", "근의 공식"],
    suggestion: `[가짜 제안] ${i.topic}: 다음 수업 시작 10분 동안 많이 막힌 개념을 다시 풀어 보세요. (학생 ${i.students.length}명 기준)`,
  }),
  writeWeeklyReport: (i: T.WeeklyReportInput): T.WeeklyReportOutput => ({
    ai_summary: `[가짜 리포트] 이번 주 복습 ${i.stats.review_count}회. 막힌 부분을 힌트로 스스로 해결했습니다.`,
  }),
};
