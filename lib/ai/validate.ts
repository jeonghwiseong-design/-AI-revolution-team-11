// AI가 돌려준 값이 types.ts의 모양과 맞는지 검사한다.
// 틀리면 callModel이 한 번 다시 요청하고, 그래도 틀리면 오류를 낸다. (기능 명세서 9장)
import type * as T from "@/lib/ai/types";

const isStr = (v: unknown): v is string => typeof v === "string" && v.trim().length > 0;
const isStrArray = (v: unknown): v is string[] =>
  Array.isArray(v) && v.every((x) => typeof x === "string");

function asObj(v: unknown): Record<string, unknown> {
  return v && typeof v === "object" ? (v as Record<string, unknown>) : {};
}

// AI-01 선택지 한 개: {label, tasks:[{plan_date, task}]}
const isPlanOption = (v: unknown): boolean => {
  const o = asObj(v);
  if (!isStr(o.label)) return false;
  if (!Array.isArray(o.tasks) || o.tasks.length === 0) return false;
  return o.tasks.every((t) => {
    const to = asObj(t);
    return isStr(to.plan_date) && isStr(to.task);
  });
};

export const validate = {
  planQuestion: (v: unknown): v is T.PlanQuestionOutput => {
    const o = asObj(v);
    return (
      isStr(o.question) &&
      Array.isArray(o.options) &&
      o.options.length >= 2 &&
      o.options.length <= 3 &&
      o.options.every(isPlanOption)
    );
  },
  reviewReply: (v: unknown): v is T.ReviewReplyOutput => isStr(asObj(v).reply),
  nextHint: (v: unknown): v is T.NextHintOutput => isStr(asObj(v).hint),
  fullSolution: (v: unknown): v is T.FullSolutionOutput => isStr(asObj(v).solution),
  summarizeReview: (v: unknown): v is T.SummarizeReviewOutput => {
    const o = asObj(v);
    return isStr(o.summary) && isStrArray(o.stuck_concepts);
  },
  analyzeClass: (v: unknown): v is T.AnalyzeClassOutput => {
    const o = asObj(v);
    return isStrArray(o.stuck_concepts) && o.stuck_concepts.length <= 3 && isStr(o.suggestion);
  },
  writeWeeklyReport: (v: unknown): v is T.WeeklyReportOutput => isStr(asObj(v).ai_summary),
};
