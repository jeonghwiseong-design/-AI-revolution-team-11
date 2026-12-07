// AI가 돌려준 값이 types.ts의 모양과 맞는지 검사한다.
// 틀리면 callModel이 한 번 다시 요청하고, 그래도 틀리면 오류를 낸다. (기능 명세서 9장)
import type * as T from "@/lib/ai/types";

const isStr = (v: unknown): v is string => typeof v === "string" && v.trim().length > 0;
const isStrArray = (v: unknown): v is string[] =>
  Array.isArray(v) && v.every((x) => typeof x === "string");

// 날짜가 YYYY-MM-DD 형식이고 실제로 존재하는 날짜인지 검사
const isYmd = (v: unknown): v is string => {
  if (typeof v !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
  const d = new Date(`${v}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v;
};

function asObj(v: unknown): Record<string, unknown> {
  return v && typeof v === "object" ? (v as Record<string, unknown>) : {};
}

// AI-01 선택지 한 개: {label, tasks:[{plan_date(YYYY-MM-DD), task}]}
const isPlanOption = (v: unknown): boolean => {
  const o = asObj(v);
  if (!isStr(o.label)) return false;
  if (!Array.isArray(o.tasks) || o.tasks.length === 0) return false;
  return o.tasks.every((t) => {
    const to = asObj(t);
    return isYmd(to.plan_date) && isStr(to.task);
  });
};

/**
 * AI-01: 모든 할 일의 plan_date가 계획 기간(plan_from~plan_to) 안에 있는지 검사.
 * planQuestion 함수에서 입력값과 함께 불러, 범위 밖 날짜가 나오면 다시 요청하게 한다.
 */
export const planDatesInRange = (
  out: { options: { tasks: { plan_date: string }[] }[] },
  plan_from: string,
  plan_to: string,
): boolean => {
  if (!isYmd(plan_from) || !isYmd(plan_to)) return true; // 기간 자체가 이상하면 여기서 막지 않음
  return out.options.every((opt) =>
    opt.tasks.every((t) => t.plan_date >= plan_from && t.plan_date <= plan_to),
  );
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
