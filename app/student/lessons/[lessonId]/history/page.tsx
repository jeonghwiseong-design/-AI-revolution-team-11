"use client";

// 기록 보기 (읽기 전용). 담당: 희찬 (기능 명세서 4장 수업별 진행 상태, S3-08, 아키텍처 명세서 4장·8장)
// 완료(done)·마감(closed)된 수업의 내 계획, 복습 대화(끝내지 못하고 마감된 복습 포함), 회고를 읽기 전용으로 표시합니다.

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import ReviewHistory from "@/components/ReviewHistory";
import {
  getLessonForStudent,
  getLessonHistory,
  type LessonHistory,
} from "@/lib/db";
import { formatKstDay } from "@/lib/utils/time";
import type { Execution, LessonForStudent } from "@/types/database";

const EXECUTION_LABEL: Record<Execution, string> = {
  done: "다 함",
  half: "절반",
  none: "못 함",
};

export default function StudentHistoryPage() {
  const params = useParams<{ lessonId: string }>();
  const lessonId = params.lessonId;

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [lesson, setLesson] = useState<LessonForStudent | null>(null);
  const [history, setHistory] = useState<LessonHistory | null>(null);

  useEffect(() => {
    let active = true;

    async function load() {
      try {
        const [lessonData, historyData] = await Promise.all([
          getLessonForStudent(lessonId),
          getLessonHistory(lessonId),
        ]);
        if (!active) return;

        setLesson(lessonData);
        setHistory(historyData);
      } catch (e) {
        if (!active) return;
        setLoadError(
          e instanceof Error ? e.message : "기록을 불러오지 못했어요",
        );
      } finally {
        if (active) setLoading(false);
      }
    }

    load();
    return () => {
      active = false;
    };
  }, [lessonId]);

  return (
    <main className="mx-auto w-full max-w-2xl space-y-5 px-4 py-6">
      <div>
        <Link
          href="/student"
          className="text-xs font-medium text-gray-500 hover:text-gray-800"
        >
          ← 내 수업 달력
        </Link>
        <div className="mt-1 flex items-center gap-2">
          <h1 className="text-xl font-bold text-gray-900">수업 기록 보기</h1>
          <span className="rounded bg-gray-100 px-2 py-0.5 text-xs font-medium text-gray-600">
            읽기 전용
          </span>
        </div>
      </div>

      {loading ? (
        <div className="rounded-2xl border border-gray-200 bg-white p-6 text-center text-sm text-gray-500">
          기록을 불러오는 중이에요…
        </div>
      ) : loadError ? (
        <p
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          {loadError}
        </p>
      ) : lesson && history ? (
        <>
          {/* 수업 정보 */}
          <section className="space-y-2 rounded-2xl border border-gray-200 bg-white p-4">
            <p className="text-xs font-medium text-gray-500">
              {formatKstDay(lesson.lesson_date)}
            </p>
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

          {/* 내 계획 (읽기 전용) */}
          <section className="space-y-3 rounded-2xl border border-gray-200 bg-white p-4">
            <h2 className="text-base font-bold text-gray-900">내 숙제 계획</h2>
            {lesson.homework === null ? (
              <p className="rounded-xl bg-gray-50 p-3.5 text-sm text-gray-600">
                숙제가 없는 수업이에요.
              </p>
            ) : history.plans.length === 0 ? (
              <p className="rounded-xl bg-gray-50 p-3.5 text-sm text-gray-500">
                세운 계획이 없어요.
              </p>
            ) : (
              <ul className="space-y-2">
                {history.plans.map((plan) => (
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
            )}
          </section>

          {/* 복습 대화·문제 사진·힌트·풀이 (S4-05 공용 ReviewHistory 부품) */}
          <ReviewHistory review={history.review} />

          {/* 회고 (읽기 전용) */}
          <section className="space-y-3 rounded-2xl border border-gray-200 bg-white p-4">
            <h2 className="text-base font-bold text-gray-900">회고</h2>
            {!history.reflection ? (
              <p className="rounded-xl bg-gray-50 p-3.5 text-sm text-gray-500">
                작성한 회고가 없어요.
              </p>
            ) : (
              <div className="space-y-3 text-sm">
                {history.reflection.execution !== null && (
                  <div className="flex items-center justify-between rounded-xl bg-gray-50 px-3.5 py-2.5">
                    <span className="text-xs font-semibold text-gray-600">
                      계획 실행 정도
                    </span>
                    <span className="font-semibold text-gray-900">
                      {EXECUTION_LABEL[history.reflection.execution]}
                    </span>
                  </div>
                )}

                <div className="rounded-xl bg-gray-50 px-3.5 py-2.5">
                  <span className="text-xs font-semibold text-gray-600">
                    헷갈린 곳
                  </span>
                  {history.reflection.confused_points.length > 0 ? (
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {history.reflection.confused_points.map((point) => (
                        <span
                          key={point}
                          className="rounded-full bg-violet-100 px-2.5 py-0.5 text-xs font-medium text-violet-800"
                        >
                          {point}
                        </span>
                      ))}
                    </div>
                  ) : (
                    <p className="mt-1 text-sm text-gray-700">없음</p>
                  )}

                  {history.reflection.confused_note && (
                    <p className="mt-2 whitespace-pre-wrap rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm text-gray-800">
                      {history.reflection.confused_note}
                    </p>
                  )}
                </div>

                <div className="flex items-center justify-between rounded-xl bg-gray-50 px-3.5 py-2.5">
                  <span className="text-xs font-semibold text-gray-600">
                    이해도
                  </span>
                  <span className="font-bold text-gray-900">
                    {history.reflection.understanding} / 5점
                  </span>
                </div>
              </div>
            )}
          </section>
        </>
      ) : null}
    </main>
  );
}
