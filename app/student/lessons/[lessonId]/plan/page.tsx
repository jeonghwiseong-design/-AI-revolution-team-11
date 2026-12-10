"use client";

// S2 계획 세우기. 담당: 희찬 (기능 명세서 S2-01~04, COM-06, 통일 명세서 4장·8장·10장)
// 데이터는 @/lib/db(getLessonForStudent, getPlans, savePlans)와 POST /api/ai/plan만,
// 날짜 계산은 @/lib/utils/time만 사용합니다.

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import AiBadge from "@/components/AiBadge";
import type { PlanOption } from "@/lib/ai/types";
import type { ApiResponse, ErrorCode } from "@/lib/api/response";
import { getLessonForStudent, getPlans, savePlans } from "@/lib/db";
import { addDays, formatKstDay, todayKst } from "@/lib/utils/time";
import type { DateString, LessonForStudent, Plan } from "@/types/database";

type LessonInfo = LessonForStudent & {
  plan_from: DateString | null;
  plan_to: DateString | null;
};

interface TaskDraft {
  id: string;
  plan_date: DateString;
  task: string;
}

interface AiPlanData {
  question: string;
  plan_from: DateString;
  plan_to: DateString;
  options: PlanOption[];
}

const BLOCKING_ERROR_CODES = new Set<ErrorCode>([
  "LOCKED",
  "FORBIDDEN",
  "INVALID_INPUT",
]);

function buildDateRange(from: DateString, to: DateString): DateString[] {
  const days: DateString[] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) {
    days.push(d);
  }
  return days;
}

function daysUntil(targetDay: DateString, today: DateString = todayKst()): number {
  if (targetDay === today) return 0;
  if (targetDay > today) {
    for (let i = 1; i <= 365; i++) {
      if (addDays(today, i) === targetDay) return i;
    }
  } else {
    for (let i = 1; i <= 365; i++) {
      if (addDays(today, -i) === targetDay) return -i;
    }
  }
  return 0;
}

function formatRemainingDays(homeworkDue: DateString): string {
  const diff = daysUntil(homeworkDue);
  if (diff > 0) return `마감까지 ${diff}일 남음`;
  if (diff === 0) return "오늘 마감";
  return "마감 지남";
}

function clampPlanDate(
  day: DateString,
  from: DateString,
  to: DateString,
): DateString {
  if (day < from) return from;
  if (day > to) return to;
  return day;
}

export default function StudentPlanPage() {
  const params = useParams<{ lessonId: string }>();
  const router = useRouter();
  const lessonId = params.lessonId;

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [lesson, setLesson] = useState<LessonInfo | null>(null);
  const [confirmedPlans, setConfirmedPlans] = useState<Plan[]>([]);

  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [planBlockedMessage, setPlanBlockedMessage] = useState<string | null>(
    null,
  );
  const [aiPlan, setAiPlan] = useState<AiPlanData | null>(null);
  const [selectedOptionIdx, setSelectedOptionIdx] = useState<number | null>(
    null,
  );

  const [draftTasks, setDraftTasks] = useState<TaskDraft[]>([]);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    async function load() {
      try {
        const [lessonData, existingPlans] = await Promise.all([
          getLessonForStudent(lessonId),
          getPlans(lessonId),
        ]);
        if (!active) return;

        setLesson(lessonData);
        setConfirmedPlans(existingPlans);

        // 이미 확정된 계획이 있거나 '숙제 없음' 수업이면 AI 계획 질문을 부르지 않음
        if (
          existingPlans.length > 0 ||
          !lessonData.homework ||
          !lessonData.plan_from ||
          !lessonData.plan_to
        ) {
          setLoading(false);
          return;
        }

        const periodFrom = lessonData.plan_from;
        setDraftTasks([
          { id: crypto.randomUUID(), plan_date: periodFrom, task: "" },
        ]);
        setLoading(false);

        // S2-02 AI 계획 질문과 선택지 불러오기
        setAiLoading(true);
        try {
          const res = await fetch("/api/ai/plan", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ lesson_id: lessonId }),
          });
          const body = (await res.json()) as ApiResponse<AiPlanData>;
          if (!active) return;

          if (!res.ok || !body.ok) {
            if (!body.ok && BLOCKING_ERROR_CODES.has(body.error.code)) {
              setPlanBlockedMessage(body.error.message);
              setAiError(null);
            } else {
              setAiError(
                body.ok
                  ? "AI 계획 추천을 불러오지 못했어요"
                  : body.error.message,
              );
            }
          } else {
            setAiPlan(body.data);
            if (body.data.options.length > 0) {
              setSelectedOptionIdx(0);
              setDraftTasks(
                body.data.options[0].tasks.map((t) => ({
                  id: crypto.randomUUID(),
                  plan_date: clampPlanDate(
                    t.plan_date,
                    body.data.plan_from,
                    body.data.plan_to,
                  ),
                  task: t.task,
                })),
              );
            }
          }
        } catch {
          if (!active) return;
          setAiError("AI 계획 추천을 불러오지 못했어요. 직접 계획을 적을 수 있어요");
        } finally {
          if (active) setAiLoading(false);
        }
      } catch (e) {
        if (!active) return;
        setLoadError(
          e instanceof Error ? e.message : "수업 정보를 불러오지 못했어요",
        );
        setLoading(false);
      }
    }

    load();
    return () => {
      active = false;
    };
  }, [lessonId]);

  const planFrom = aiPlan?.plan_from ?? lesson?.plan_from ?? null;
  const planTo = aiPlan?.plan_to ?? lesson?.plan_to ?? null;
  const allowedDates =
    planFrom && planTo ? buildDateRange(planFrom, planTo) : [];

  function handleSelectOption(index: number) {
    if (!aiPlan) return;
    const option = aiPlan.options[index];
    if (!option) return;

    setSelectedOptionIdx(index);
    setSaveError(null);
    setDraftTasks(
      option.tasks.map((t) => ({
        id: crypto.randomUUID(),
        plan_date: clampPlanDate(t.plan_date, aiPlan.plan_from, aiPlan.plan_to),
        task: t.task,
      })),
    );
  }

  async function handleRetryAiPlan() {
    setAiError(null);
    setAiLoading(true);
    try {
      const res = await fetch("/api/ai/plan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ lesson_id: lessonId }),
      });
      const body = (await res.json()) as ApiResponse<AiPlanData>;
      if (!res.ok || !body.ok) {
        if (!body.ok && BLOCKING_ERROR_CODES.has(body.error.code)) {
          setPlanBlockedMessage(body.error.message);
          setAiError(null);
        } else {
          setAiError(
            body.ok ? "AI 계획 추천을 불러오지 못했어요" : body.error.message,
          );
        }
        return;
      }
      setAiPlan(body.data);
      if (body.data.options.length > 0) {
        setSelectedOptionIdx(0);
        setDraftTasks(
          body.data.options[0].tasks.map((t) => ({
            id: crypto.randomUUID(),
            plan_date: clampPlanDate(
              t.plan_date,
              body.data.plan_from,
              body.data.plan_to,
            ),
            task: t.task,
          })),
        );
      }
    } catch {
      setAiError("AI 계획 추천을 불러오지 못했어요. 직접 계획을 적을 수 있어요");
    } finally {
      setAiLoading(false);
    }
  }

  function handleAddTaskRow() {
    if (!planFrom) return;
    const nextDate =
      allowedDates[Math.min(draftTasks.length, allowedDates.length - 1)] ??
      planFrom;
    setDraftTasks((prev) => [
      ...prev,
      { id: crypto.randomUUID(), plan_date: nextDate, task: "" },
    ]);
  }

  function handleRemoveTaskRow(id: string) {
    if (draftTasks.length <= 1) return;
    setDraftTasks((prev) => prev.filter((row) => row.id !== id));
  }

  function handleChangeTaskRow(
    id: string,
    field: "plan_date" | "task",
    value: string,
  ) {
    setDraftTasks((prev) =>
      prev.map((row) => (row.id === id ? { ...row, [field]: value } : row)),
    );
  }

  async function handleConfirmSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSaveError(null);

    if (!planFrom || !planTo) {
      setSaveError("계획 기간을 확인할 수 없어요");
      return;
    }

    const cleaned = draftTasks.map((row) => ({
      plan_date: row.plan_date,
      task: row.task.trim(),
    }));

    if (cleaned.length === 0) {
      setSaveError("할 일을 하나 이상 넣어 주세요");
      return;
    }
    if (cleaned.some((row) => row.task === "")) {
      setSaveError("할 일 내용을 입력해 주세요");
      return;
    }
    if (
      cleaned.some(
        (row) => row.plan_date < planFrom || row.plan_date > planTo,
      )
    ) {
      setSaveError(
        `계획 날짜는 ${formatKstDay(planFrom)} ~ ${formatKstDay(planTo)} 사이에서만 고를 수 있어요`,
      );
      return;
    }

    setSaving(true);
    try {
      const saved = await savePlans(lessonId, cleaned);
      setConfirmedPlans(saved);
    } catch (e) {
      setSaveError(
        e instanceof Error ? e.message : "계획을 저장하지 못했어요",
      );
    } finally {
      setSaving(false);
    }
  }

  const isConfirmed = confirmedPlans.length > 0;
  const isNoHomework = lesson !== null && !lesson.homework;

  return (
    <main className="mx-auto w-full max-w-2xl space-y-5 px-4 py-6">
      <div>
        <Link
          href="/student"
          className="text-xs font-medium text-gray-500 hover:text-gray-800"
        >
          ← 내 수업 달력
        </Link>
        <h1 className="mt-1 text-xl font-bold text-gray-900">계획 세우기</h1>
      </div>

      {loading ? (
        <div className="rounded-2xl border border-gray-200 bg-white p-6 text-center text-sm text-gray-500">
          수업 정보를 불러오는 중이에요…
        </div>
      ) : loadError ? (
        <p
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          {loadError}
        </p>
      ) : lesson ? (
        <>
          {/* S2-01 수업·숙제 정보 */}
          <section className="space-y-2 rounded-2xl border border-gray-200 bg-white p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-medium text-gray-500">
                {formatKstDay(lesson.lesson_date)}
              </span>
              {lesson.homework_due && (
                <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
                  {formatRemainingDays(lesson.homework_due)}
                </span>
              )}
            </div>
            <h2 className="text-base font-bold text-gray-900">{lesson.topic}</h2>
            <div className="rounded-xl bg-gray-50 px-3.5 py-2.5 text-sm text-gray-700">
              <p>
                <span className="font-semibold text-gray-900">숙제 범위:</span>{" "}
                {lesson.homework ?? "숙제 없음"}
              </p>
              {lesson.homework_due && (
                <p className="mt-1 text-xs text-gray-600">
                  숙제 마감일: {formatKstDay(lesson.homework_due)}
                </p>
              )}
            </div>
          </section>

          {isNoHomework ? (
            <section className="space-y-4 rounded-2xl border border-gray-200 bg-white p-5">
              <p className="text-sm text-gray-700">
                숙제가 없는 수업이라 계획을 세우지 않고 바로 복습으로 넘어가요.
              </p>
              <button
                type="button"
                onClick={() =>
                  router.push(`/student/lessons/${lessonId}/review`)
                }
                className="w-full rounded-lg bg-gray-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-gray-800"
              >
                복습하러 가기
              </button>
            </section>
          ) : isConfirmed ? (
            /* S2-03 확정 완료 (읽기 전용) & S2-04 복습하러 가기 */
            <section className="space-y-4 rounded-2xl border border-gray-200 bg-white p-5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base font-bold text-gray-900">
                  확정한 숙제 계획
                </h2>
                <span className="rounded bg-emerald-100 px-2 py-0.5 text-xs font-semibold text-emerald-800">
                  확정 완료
                </span>
              </div>
              <p className="text-xs text-gray-500">
                확정한 계획은 수정할 수 없어요.
              </p>

              <ul className="space-y-2">
                {confirmedPlans.map((plan) => (
                  <li
                    key={plan.id}
                    className="flex items-start justify-between gap-3 rounded-xl border border-gray-200 bg-gray-50 px-3.5 py-2.5 text-sm"
                  >
                    <span className="shrink-0 font-semibold text-gray-700">
                      {formatKstDay(plan.plan_date)}
                    </span>
                    <span className="flex-1 text-right text-gray-900">
                      {plan.task}
                    </span>
                  </li>
                ))}
              </ul>

              <button
                type="button"
                onClick={() =>
                  router.push(`/student/lessons/${lessonId}/review`)
                }
                className="w-full rounded-lg bg-gray-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-gray-800"
              >
                복습하러 가기
              </button>
            </section>
          ) : planBlockedMessage ? (
            /* LOCKED / FORBIDDEN / INVALID_INPUT: 이유 문구만 표시하고 재시도 버튼과 확정 폼 숨김 */
            <p
              role="alert"
              className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
            >
              {planBlockedMessage}
            </p>
          ) : (
            <>
              {/* S2-02 AI 계획 질문 및 선택지 (COM-06 'AI' 표시) */}
              <section className="space-y-3 rounded-2xl border border-gray-200 bg-white p-4">
                <div className="flex items-center gap-2">
                  <AiBadge variant="ai" />
                  <h2 className="text-sm font-bold text-gray-900">
                    계획 추천
                  </h2>
                </div>

                {aiLoading ? (
                  <p className="py-3 text-sm text-gray-500">
                    AI가 숙제 계획을 추천하고 있어요…
                  </p>
                ) : aiError ? (
                  <div className="space-y-2 rounded-xl border border-amber-200 bg-amber-50 p-3">
                    <p className="text-xs text-amber-800">{aiError}</p>
                    <button
                      type="button"
                      onClick={handleRetryAiPlan}
                      className="rounded-lg border border-amber-300 bg-white px-3 py-1 text-xs font-medium text-amber-900 hover:bg-amber-100"
                    >
                      다시 추천받기
                    </button>
                  </div>
                ) : aiPlan ? (
                  <div className="space-y-3">
                    <p className="text-sm font-medium text-gray-800">
                      {aiPlan.question}
                    </p>
                    <div className="space-y-2">
                      {aiPlan.options.map((option, idx) => {
                        const selected = selectedOptionIdx === idx;
                        return (
                          <button
                            key={`${option.label}-${idx}`}
                            type="button"
                            onClick={() => handleSelectOption(idx)}
                            aria-pressed={selected}
                            className={`w-full rounded-xl border p-3 text-left transition ${
                              selected
                                ? "border-violet-600 bg-violet-50/70"
                                : "border-gray-200 bg-white hover:bg-gray-50"
                            }`}
                          >
                            <p className="text-sm font-semibold text-gray-900">
                              {option.label}
                            </p>
                            <ul className="mt-1.5 space-y-0.5 text-xs text-gray-600">
                              {option.tasks.map((t, tIdx) => (
                                <li key={`${t.plan_date}-${tIdx}`}>
                                  {formatKstDay(
                                    clampPlanDate(
                                      t.plan_date,
                                      aiPlan.plan_from,
                                      aiPlan.plan_to,
                                    ),
                                  )}
                                  : {t.task}
                                </li>
                              ))}
                            </ul>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ) : null}
              </section>

              {/* S2-03 날짜별 할 일 수정 및 계획 확정 */}
              <form
                onSubmit={handleConfirmSubmit}
                className="space-y-4 rounded-2xl border border-gray-200 bg-white p-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-sm font-bold text-gray-900">
                      날짜별 할 일 정하기
                    </h2>
                    {planFrom && planTo && (
                      <p className="mt-0.5 text-xs text-gray-500">
                        계획 기간: {formatKstDay(planFrom)} ~{" "}
                        {formatKstDay(planTo)} (확정 후 수정 불가)
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={handleAddTaskRow}
                    disabled={!planFrom}
                    className="rounded-lg border border-gray-300 px-2.5 py-1 text-xs font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
                  >
                    + 할 일 추가
                  </button>
                </div>

                <div className="space-y-2">
                  {draftTasks.map((row, idx) => (
                    <div
                      key={row.id}
                      className="flex flex-col gap-2 rounded-xl border border-gray-200 bg-gray-50 p-2.5 sm:flex-row sm:items-center"
                    >
                      <select
                        aria-label={`할 일 ${idx + 1} 날짜`}
                        value={row.plan_date}
                        onChange={(e) =>
                          handleChangeTaskRow(row.id, "plan_date", e.target.value)
                        }
                        className="rounded-lg border border-gray-300 bg-white px-2.5 py-2 text-xs font-medium text-gray-900"
                      >
                        {allowedDates.map((d) => (
                          <option key={d} value={d}>
                            {formatKstDay(d)}
                          </option>
                        ))}
                      </select>

                      <input
                        aria-label={`할 일 ${idx + 1} 내용`}
                        type="text"
                        required
                        value={row.task}
                        onChange={(e) =>
                          handleChangeTaskRow(row.id, "task", e.target.value)
                        }
                        placeholder="할 일 입력 (예: 쎈 p.42~43 풀기)"
                        className="flex-1 rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 outline-none focus:border-gray-900"
                      />

                      {draftTasks.length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleRemoveTaskRow(row.id)}
                          className="self-end rounded-lg border border-gray-300 bg-white px-2.5 py-2 text-xs text-gray-600 hover:bg-gray-100 sm:self-auto"
                        >
                          삭제
                        </button>
                      )}
                    </div>
                  ))}
                </div>

                {saveError && (
                  <p
                    role="alert"
                    className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
                  >
                    {saveError}
                  </p>
                )}

                <div className="space-y-2 pt-1">
                  <button
                    type="submit"
                    disabled={saving}
                    className="w-full rounded-lg bg-gray-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-gray-800 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {saving ? "확정 중…" : "계획 확정하기"}
                  </button>

                  {/* S2-04: 확정 전에는 비활성 */}
                  <button
                    type="button"
                    disabled
                    className="w-full cursor-not-allowed rounded-lg border border-gray-200 bg-gray-100 px-4 py-2.5 text-sm font-semibold text-gray-400"
                  >
                    복습하러 가기
                  </button>
                </div>
              </form>
            </>
          )}
        </>
      ) : null}
    </main>
  );
}
