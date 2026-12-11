"use client";

// S4 회고. 담당: 희찬 (기능 명세서 S4-01~05, 9장, 통일 명세서 4장·8장·10장)
// 데이터는 @/lib/db(getLessonForStudent, getReflectionPoints, getLessonHistory, saveReflection)만,
// 복습 대화 보기는 @/components/ReviewHistory를 모달 팝업으로 사용합니다.

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import ReviewHistory from "@/components/ReviewHistory";
import {
  getLessonForStudent,
  getLessonHistory,
  getReflectionPoints,
  saveReflection,
  type LessonHistory,
} from "@/lib/db";
import { formatKstDay, hasEnded } from "@/lib/utils/time";
import type { Execution, LessonForStudent } from "@/types/database";

const NOTE_MAX = 100;
const charLength = (s: string) => [...s].length;

const EXECUTION_OPTIONS: { value: Execution; label: string }[] = [
  { value: "done", label: "다 함" },
  { value: "half", label: "절반" },
  { value: "none", label: "못 함" },
];

const UNDERSTANDING_SCORES = [1, 2, 3, 4, 5] as const;

export default function StudentReflectPage() {
  const params = useParams<{ lessonId: string }>();
  const router = useRouter();
  const lessonId = params.lessonId;

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [lesson, setLesson] = useState<LessonForStudent | null>(null);
  const [points, setPoints] = useState<string[] | null>(null);
  const [reviewHistory, setReviewHistory] =
    useState<LessonHistory["review"]>(null);
  const [alreadyReflected, setAlreadyReflected] = useState(false);

  // S4-01~03 입력 상태
  const [execution, setExecution] = useState<Execution | null>(null);
  const [confusedPoints, setConfusedPoints] = useState<string[]>([]);
  const [selectedNone, setSelectedNone] = useState(false);
  const [confusedNote, setConfusedNote] = useState("");
  const [understanding, setUnderstanding] = useState<number | null>(null);

  // S4-05 복습 대화 보기 팝업
  const [showReviewModal, setShowReviewModal] = useState(false);

  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    async function load() {
      try {
        const [lessonData, reflectionPoints, history] = await Promise.all([
          getLessonForStudent(lessonId),
          getReflectionPoints(lessonId),
          getLessonHistory(lessonId),
        ]);
        if (!active) return;

        setLesson(lessonData);
        setPoints(reflectionPoints);
        setReviewHistory(history.review);
        setAlreadyReflected(history.reflection !== null);
      } catch (e) {
        if (!active) return;
        setLoadError(
          e instanceof Error ? e.message : "회고 화면을 불러오지 못했어요",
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

  function handleTogglePoint(tag: string) {
    setSelectedNone(false);
    setConfusedPoints((prev) =>
      prev.includes(tag) ? prev.filter((p) => p !== tag) : [...prev, tag],
    );
  }

  function handleSelectNone() {
    setSelectedNone(true);
    setConfusedPoints([]);
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!lesson) return;
    setSaveError(null);

    const hasHomework = lesson.homework !== null;
    if (hasHomework && !execution) {
      setSaveError("계획 실행 정도를 선택해 주세요");
      return;
    }
    if (!selectedNone && confusedPoints.length === 0) {
      setSaveError("헷갈린 곳에서 강조 포인트를 고르거나 '없음'을 선택해 주세요");
      return;
    }
    const trimmedNote = confusedNote.trim();
    if (trimmedNote && charLength(trimmedNote) > NOTE_MAX) {
      setSaveError(`짧은 글은 ${NOTE_MAX}자까지 쓸 수 있어요`);
      return;
    }
    if (understanding === null) {
      setSaveError("이해도를 1~5점 중에서 골라 주세요");
      return;
    }

    setSaving(true);
    try {
      await saveReflection(lessonId, {
        execution: hasHomework ? execution : null,
        confused_points: selectedNone ? [] : confusedPoints,
        confused_note: trimmedNote || null,
        understanding,
      });

      // S4-04 저장 후 홈(S0)으로 이동
      router.replace("/student");
      router.refresh();
    } catch (err) {
      setSaveError(
        err instanceof Error ? err.message : "회고를 저장하지 못했어요",
      );
    } finally {
      setSaving(false);
    }
  }

  const hasHomework = lesson !== null && lesson.homework !== null;
  const deadlinePassed =
    lesson !== null &&
    Boolean(lesson.reflect_deadline) &&
    hasEnded(lesson.reflect_deadline);

  return (
    <main className="mx-auto w-full max-w-2xl space-y-5 px-4 py-6">
      {/* 상단 머리글 + S4-05 위쪽 '복습 대화 보기' 버튼 */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <Link
            href="/student"
            className="text-xs font-medium text-gray-500 hover:text-gray-800"
          >
            ← 내 수업 달력
          </Link>
          <h1 className="mt-1 text-xl font-bold text-gray-900">회고</h1>
        </div>

        {!loading && !loadError && (
          <button
            type="button"
            onClick={() => setShowReviewModal(true)}
            className="rounded-lg border border-gray-300 bg-white px-3.5 py-2 text-xs font-semibold text-gray-800 transition hover:bg-gray-50"
          >
            복습 대화 보기
          </button>
        )}
      </div>

      {loading ? (
        <div className="rounded-2xl border border-gray-200 bg-white p-6 text-center text-sm text-gray-500">
          회고 정보를 불러오는 중이에요…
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
          <section className="rounded-2xl border border-gray-200 bg-white p-4">
            <p className="text-xs font-medium text-gray-500">
              {formatKstDay(lesson.lesson_date)}
            </p>
            <h2 className="mt-1 text-base font-bold text-gray-900">
              {lesson.topic}
            </h2>
          </section>

          {alreadyReflected ? (
            <section className="space-y-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
              <p className="font-semibold">이미 회고를 저장했어요.</p>
              <p className="text-xs text-emerald-800">
                저장한 회고는 수정할 수 없어요.
              </p>
              <Link
                href={`/student/lessons/${lessonId}/history`}
                className="inline-block rounded-lg bg-gray-900 px-3.5 py-2 text-xs font-semibold text-white"
              >
                기록 보기
              </Link>
            </section>
          ) : deadlinePassed ? (
            <section className="space-y-3 rounded-2xl border border-gray-200 bg-gray-50 p-4 text-sm text-gray-800">
              <p className="font-semibold text-gray-900">
                회고 마감이 지나 잠겼어요
              </p>
              <Link
                href={`/student/lessons/${lessonId}/history`}
                className="inline-block rounded-lg bg-gray-900 px-3.5 py-2 text-xs font-semibold text-white"
              >
                기록 보기
              </Link>
            </section>
          ) : points === null ? (
            <section className="space-y-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
              <p className="font-semibold">
                복습을 끝낸 뒤에 회고를 작성할 수 있어요.
              </p>
              <Link
                href={`/student/lessons/${lessonId}/review`}
                className="inline-block rounded-lg bg-gray-900 px-3.5 py-2 text-xs font-semibold text-white"
              >
                복습하러 가기
              </Link>
            </section>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-5">
              {/* S4-01 계획 실행 정도 ('숙제 없음' 수업에서는 숨김) */}
              {hasHomework && (
                <section className="space-y-3 rounded-2xl border border-gray-200 bg-white p-4">
                  <div>
                    <h2 className="text-sm font-bold text-gray-900">
                      계획 실행 정도
                    </h2>
                    <p className="mt-0.5 text-xs text-gray-500">
                      이번 수업 숙제 계획을 얼마나 지켰나요?
                    </p>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    {EXECUTION_OPTIONS.map((opt) => {
                      const selected = execution === opt.value;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => setExecution(opt.value)}
                          aria-pressed={selected}
                          className={`rounded-xl border py-2.5 text-sm font-semibold transition ${
                            selected
                              ? "border-gray-900 bg-gray-900 text-white"
                              : "border-gray-300 bg-white text-gray-800 hover:bg-gray-50"
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </section>
              )}

              {/* S4-02 헷갈린 곳 (강조 포인트 여러 개 또는 '없음' + 짧은 글 최대 100자) */}
              <section className="space-y-3 rounded-2xl border border-gray-200 bg-white p-4">
                <div>
                  <h2 className="text-sm font-bold text-gray-900">헷갈린 곳</h2>
                  <p className="mt-0.5 text-xs text-gray-500">
                    선생님이 강조한 포인트 중 헷갈린 항목을 모두 고르거나
                    &apos;없음&apos;을 선택해 주세요.
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  {points.map((tag) => {
                    const selected =
                      !selectedNone && confusedPoints.includes(tag);
                    return (
                      <button
                        key={tag}
                        type="button"
                        onClick={() => handleTogglePoint(tag)}
                        aria-pressed={selected}
                        className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
                          selected
                            ? "border-violet-700 bg-violet-700 text-white"
                            : "border-gray-300 bg-white text-gray-800 hover:bg-gray-50"
                        }`}
                      >
                        {tag}
                      </button>
                    );
                  })}

                  <button
                    type="button"
                    onClick={handleSelectNone}
                    aria-pressed={selectedNone}
                    className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
                      selectedNone
                        ? "border-gray-900 bg-gray-900 text-white"
                        : "border-gray-300 bg-white text-gray-700 hover:bg-gray-50"
                    }`}
                  >
                    없음
                  </button>
                </div>

                <div className="pt-1">
                  <div className="mb-1.5 flex items-center justify-between">
                    <label
                      htmlFor="reflect-note"
                      className="text-xs font-semibold text-gray-700"
                    >
                      짧은 소감·메모 (선택)
                    </label>
                    <span className="text-xs text-gray-500">
                      {charLength(confusedNote)}/{NOTE_MAX}자
                    </span>
                  </div>
                  <textarea
                    id="reflect-note"
                    rows={3}
                    maxLength={NOTE_MAX}
                    value={confusedNote}
                    onChange={(e) => setConfusedNote(e.target.value)}
                    placeholder="어려웠거나 기억에 남는 내용을 짧게 적어 주세요"
                    className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 outline-none focus:border-gray-900"
                  />
                </div>
              </section>

              {/* S4-03 이해도 (1~5점) */}
              <section className="space-y-3 rounded-2xl border border-gray-200 bg-white p-4">
                <div>
                  <h2 className="text-sm font-bold text-gray-900">이해도</h2>
                  <p className="mt-0.5 text-xs text-gray-500">
                    이번 수업 내용을 얼마나 이해했나요? (1점 ~ 5점)
                  </p>
                </div>

                <div className="grid grid-cols-5 gap-2">
                  {UNDERSTANDING_SCORES.map((score) => {
                    const selected = understanding === score;
                    return (
                      <button
                        key={score}
                        type="button"
                        onClick={() => setUnderstanding(score)}
                        aria-pressed={selected}
                        className={`rounded-xl border py-2.5 text-sm font-bold transition ${
                          selected
                            ? "border-gray-900 bg-gray-900 text-white"
                            : "border-gray-300 bg-white text-gray-800 hover:bg-gray-50"
                        }`}
                      >
                        {score}점
                      </button>
                    );
                  })}
                </div>
              </section>

              {saveError && (
                <p
                  role="alert"
                  className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
                >
                  {saveError}
                </p>
              )}

              {/* S4-04 회고 저장 (저장 후 수정 불가) */}
              <div className="space-y-1.5">
                <button
                  type="submit"
                  disabled={saving}
                  className="w-full rounded-lg bg-gray-900 px-4 py-3 text-sm font-semibold text-white transition hover:bg-gray-800 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {saving ? "저장 중…" : "회고 저장"}
                </button>
                <p className="text-center text-xs text-gray-500">
                  저장한 회고는 수정할 수 없어요.
                </p>
              </div>
            </form>
          )}
        </>
      ) : null}

      {/* S4-05 복습 대화 보기 팝업 */}
      {showReviewModal && (
        <ReviewHistory
          review={reviewHistory}
          modal
          onClose={() => setShowReviewModal(false)}
        />
      )}
    </main>
  );
}
