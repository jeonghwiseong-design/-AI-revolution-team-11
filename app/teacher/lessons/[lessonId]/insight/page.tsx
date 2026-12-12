"use client";

// T2 반 학습 현황. 담당: 희찬 (기능 명세서 T2-01~05, COM-06, 통일 명세서 4장·8장)
// 데이터는 @/lib/db(getInsight, getStudentLessonDetail, saveTeacherComment)만 사용합니다.
// AI 분석(T2-02·04)에는 'AI·참고용'(AiBadge variant="reference")을 붙이고,
// 선생님 코멘트(T2-05)에는 AI 표시를 붙이지 않으며, 값이 없는 지표는 '–'로 표시합니다.

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import AiBadge from "@/components/AiBadge";
import {
  getInsight,
  getStudentLessonDetail,
  saveTeacherComment,
  type InsightView,
} from "@/lib/db";
import { formatKstDay, formatKstTime, toKstDate } from "@/lib/utils/time";
import type {
  Execution,
  StudentLessonDetail,
  StudentStatus,
} from "@/types/database";

const COMMENT_MAX = 300;
const charLength = (s: string) => [...s].length;

const EXECUTION_LABEL: Record<Execution, string> = {
  done: "다 함",
  half: "절반",
  none: "못 함",
};

function formatDateTimeKst(iso: string): string {
  const day = toKstDate(new Date(iso));
  return `${formatKstDay(day)} ${formatKstTime(iso)}`;
}

// 통일 명세서 4장 T2 빈 상태 문구용: 요일 없이 '{M월 D일 HH:mm}' 형식으로 변환
function formatInsightAtKst(iso: string): string {
  const [, month, day] = toKstDate(new Date(iso)).split("-").map(Number);
  return `${month}월 ${day}일 ${formatKstTime(iso)}`;
}

export default function TeacherInsightPage() {
  const params = useParams<{ lessonId: string }>();
  const lessonId = params.lessonId;

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [data, setData] = useState<InsightView | null>(null);

  // T2-03 학생 상세 팝업 상태
  const [selectedStudent, setSelectedStudent] = useState<StudentStatus | null>(
    null,
  );
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);
  const [detail, setDetail] = useState<StudentLessonDetail | null>(null);
  const activeDetailRequestRef = useRef<string | null>(null);

  // T2-05 학생별 코멘트 작성·수정 상태
  const [editingStudentId, setEditingStudentId] = useState<string | null>(null);
  const [commentDraft, setCommentDraft] = useState("");
  const [savingComment, setSavingComment] = useState(false);
  const [commentError, setCommentError] = useState<string | null>(null);
  const [savedNoticeId, setSavedNoticeId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    async function load() {
      try {
        const result = await getInsight(lessonId);
        if (!active) return;
        setData(result);
      } catch (e) {
        if (!active) return;
        setLoadError(
          e instanceof Error ? e.message : "반 학습 현황을 불러오지 못했어요",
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

  const handleCloseDetail = useCallback(() => {
    // 팝업을 닫은 뒤 늦게 도착한 이전 요청 응답이 상태를 덮어쓰지 않도록 요청 ID 초기화
    activeDetailRequestRef.current = null;
    setSelectedStudent(null);
    setDetailLoading(false);
    setDetailError(null);
    setDetail(null);
  }, []);

  useEffect(() => {
    if (!selectedStudent) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") handleCloseDetail();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [selectedStudent, handleCloseDetail]);

  async function handleOpenDetail(student: StudentStatus) {
    // 빠르게 다른 학생을 연속 클릭하거나 팝업을 닫았을 때 이전 요청 응답이 최신 상태를 덮어쓰지 않도록 현재 요청 studentId를 추적
    const studentId = student.student_id;
    activeDetailRequestRef.current = studentId;
    setSelectedStudent(student);
    setDetail(null);
    setDetailError(null);
    setDetailLoading(true);
    try {
      const result = await getStudentLessonDetail(lessonId, studentId);
      if (activeDetailRequestRef.current !== studentId) return;
      setDetail(result);
    } catch (e) {
      if (activeDetailRequestRef.current !== studentId) return;
      setDetailError(
        e instanceof Error ? e.message : "학생 기록을 불러오지 못했어요",
      );
    } finally {
      if (activeDetailRequestRef.current === studentId) {
        setDetailLoading(false);
      }
    }
  }

  function handleStartEditComment(studentId: string) {
    setCommentError(null);
    setSavedNoticeId(null);
    setEditingStudentId(studentId);
    setCommentDraft(data?.comments[studentId]?.comment ?? "");
  }

  async function handleSaveComment(
    e: FormEvent<HTMLFormElement>,
    studentId: string,
  ) {
    e.preventDefault();
    setCommentError(null);
    setSavedNoticeId(null);

    const trimmed = commentDraft.trim();
    if (charLength(trimmed) < 1 || charLength(trimmed) > COMMENT_MAX) {
      setCommentError(`코멘트는 1~${COMMENT_MAX}자로 써 주세요`);
      return;
    }

    setSavingComment(true);
    try {
      const saved = await saveTeacherComment(lessonId, studentId, trimmed);
      setData((prev) =>
        prev
          ? {
              ...prev,
              comments: { ...prev.comments, [studentId]: saved },
            }
          : prev,
      );
      setEditingStudentId(null);
      setSavedNoticeId(studentId);
    } catch (err) {
      setCommentError(
        err instanceof Error ? err.message : "코멘트를 저장하지 못했어요",
      );
    } finally {
      setSavingComment(false);
    }
  }

  const overview = data?.overview ?? null;
  const insight = data?.insight ?? null;

  return (
    <main className="mx-auto w-full max-w-5xl space-y-6 px-6 py-8">
      <div>
        <Link
          href="/teacher"
          className="text-xs font-medium text-gray-600 hover:text-gray-800"
        >
          ← 선생님 홈 (2주 달력)
        </Link>
        <h1 className="mt-1 text-2xl font-extrabold text-gray-900">반 학습 현황</h1>
        <p className="mt-1 text-xs text-gray-600">
          수업 날짜 전에 반에 들어왔고 반 현황 생성 시각 전에 학부모 동의가
          끝난 대상 학생만 집계돼요.
        </p>
      </div>

      {loading ? (
        <div className="rounded-3xl bg-white p-6 text-center text-sm text-gray-600">
          반 학습 현황을 불러오는 중이에요…
        </div>
      ) : loadError ? (
        <p
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          {loadError}
        </p>
      ) : overview && data ? (
        <>
          {/* T2-01 수업 요약 지표 (값 없으면 '–') */}
          <section
            aria-label="수업 요약"
            className="grid grid-cols-1 gap-4 sm:grid-cols-3"
          >
            <div className="rounded-3xl bg-white p-5">
              <p className="text-xs font-medium text-gray-600">계획 실행률</p>
              <p className="mt-2 text-2xl font-bold text-gray-900">
                {overview.plan_rate !== null ? `${overview.plan_rate}%` : "–"}
              </p>
            </div>

            <div className="rounded-3xl bg-white p-5">
              <p className="text-xs font-medium text-gray-600">복습 참여</p>
              <p className="mt-2 text-2xl font-bold text-gray-900">
                {overview.target_count > 0
                  ? `${overview.review_count} / ${overview.target_count}명`
                  : "–"}
              </p>
            </div>

            <div className="rounded-3xl bg-white p-5">
              <p className="text-xs font-medium text-gray-600">평균 이해도</p>
              <p className="mt-2 text-2xl font-bold text-gray-900">
                {overview.avg_understanding !== null
                  ? `${overview.avg_understanding.toFixed(1)} / 5점`
                  : "–"}
              </p>
            </div>
          </section>

          {/* T2-02 많이 막힌 개념 + T2-04 다음 수업 제안 ('AI·참고용') */}
          {insight === null ? (
            <section className="space-y-3 rounded-3xl bg-white p-5">
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold text-gray-900">
                  많이 막힌 개념 · 다음 수업 제안
                </h2>
                <AiBadge variant="reference" />
              </div>
              <p className="rounded-xl bg-gray-50 p-4 text-sm text-gray-600">
                반 현황은 {formatInsightAtKst(data.insight_at)}에 만들어져요
              </p>
            </section>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <section className="space-y-3 rounded-3xl bg-white p-5">
                <div className="flex items-center gap-2">
                  <h2 className="text-base font-bold text-gray-900">
                    많이 막힌 개념
                  </h2>
                  <AiBadge variant="reference" />
                </div>

                {!insight.has_activity ? (
                  <p className="rounded-xl bg-gray-50 p-4 text-sm text-gray-600">
                    아직 학생 기록이 없어요
                  </p>
                ) : insight.stuck_concepts.length === 0 ? (
                  <p className="rounded-xl bg-gray-50 p-4 text-sm text-gray-600">
                    많이 막힌 개념이 없어요
                  </p>
                ) : (
                  <ol className="space-y-2">
                    {insight.stuck_concepts.slice(0, 3).map((concept, idx) => (
                      <li
                        key={concept}
                        className="flex items-center gap-2.5 rounded-xl bg-gray-50 px-3.5 py-2.5 text-sm text-gray-900"
                      >
                        <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-violet-100 text-xs font-bold text-violet-800">
                          {idx + 1}
                        </span>
                        <span className="font-medium">{concept}</span>
                      </li>
                    ))}
                  </ol>
                )}
              </section>

              <section className="space-y-3 rounded-3xl bg-white p-5">
                <div className="flex items-center gap-2">
                  <h2 className="text-base font-bold text-gray-900">
                    다음 수업 제안
                  </h2>
                  <AiBadge variant="reference" />
                </div>

                {!insight.has_activity ? (
                  <p className="rounded-xl bg-gray-50 p-4 text-sm text-gray-600">
                    아직 학생 기록이 없어요
                  </p>
                ) : (
                  <p className="whitespace-pre-wrap rounded-xl bg-gray-50 p-4 text-sm leading-relaxed text-gray-800">
                    {insight.suggestion || "–"}
                  </p>
                )}
              </section>
            </div>
          )}

          {/* T2-03 학생별 현황표 & T2-05 학생별 선생님 코멘트 (AI 표시 없음) */}
          <section className="space-y-3 rounded-3xl bg-white p-5">
            <div>
              <h2 className="text-base font-bold text-gray-900">
                학생별 현황 및 선생님 코멘트
              </h2>
              <p className="mt-0.5 text-xs text-gray-600">
                학생 이름을 누르면 계획과 회고 내용을 확인할 수 있어요.
                코멘트는 AI에 보내지 않고 주간 리포트에만 원문으로 전달돼요.
              </p>
            </div>

            {overview.students.length === 0 ? (
              <p className="rounded-xl bg-gray-50 p-5 text-center text-sm text-gray-600">
                아직 학생 기록이 없어요
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[680px] border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-gray-200 text-xs font-semibold text-gray-600">
                      <th className="whitespace-nowrap py-2.5 pr-3">학생</th>
                      <th className="whitespace-nowrap px-3 py-2.5">계획</th>
                      <th className="whitespace-nowrap px-3 py-2.5">복습</th>
                      <th className="whitespace-nowrap px-3 py-2.5">회고</th>
                      <th className="whitespace-nowrap px-3 py-2.5">실행률</th>
                      <th className="whitespace-nowrap px-3 py-2.5">이해도</th>
                      <th className="whitespace-nowrap py-2.5 pl-3">선생님 코멘트</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {overview.students.map((student) => {
                      const savedComment =
                        data.comments[student.student_id] ?? null;
                      const isEditing = editingStudentId === student.student_id;

                      return (
                        <tr key={student.student_id} className="align-top">
                          <td className="py-3 pr-3">
                            <button
                              type="button"
                              onClick={() => handleOpenDetail(student)}
                              className="whitespace-nowrap font-semibold text-gray-900 underline hover:text-violet-700"
                            >
                              {student.name}
                            </button>
                          </td>
                          <td className="px-3 py-3 text-xs">
                            <span
                              className={`whitespace-nowrap rounded px-2 py-0.5 font-medium ${
                                student.planned
                                  ? "bg-emerald-100 text-emerald-800"
                                  : "bg-gray-100 text-gray-600"
                              }`}
                            >
                              {student.planned ? "완료" : "미완료"}
                            </span>
                          </td>
                          <td className="px-3 py-3 text-xs">
                            <span
                              className={`whitespace-nowrap rounded px-2 py-0.5 font-medium ${
                                student.reviewed
                                  ? "bg-emerald-100 text-emerald-800"
                                  : "bg-gray-100 text-gray-600"
                              }`}
                            >
                              {student.reviewed ? "완료" : "미완료"}
                            </span>
                          </td>
                          <td className="px-3 py-3 text-xs">
                            <span
                              className={`whitespace-nowrap rounded px-2 py-0.5 font-medium ${
                                student.reflected
                                  ? "bg-emerald-100 text-emerald-800"
                                  : "bg-gray-100 text-gray-600"
                              }`}
                            >
                              {student.reflected ? "완료" : "미완료"}
                            </span>
                          </td>
                          <td className="px-3 py-3 font-medium text-gray-800">
                            {student.plan_rate !== null
                              ? `${student.plan_rate}%`
                              : "–"}
                          </td>
                          <td className="px-3 py-3 font-medium text-gray-800">
                            {student.understanding !== null
                              ? `${student.understanding}점`
                              : "–"}
                          </td>
                          <td className="min-w-[240px] py-3 pl-3">
                            {isEditing ? (
                              <form
                                onSubmit={(e) =>
                                  handleSaveComment(e, student.student_id)
                                }
                                className="space-y-2"
                              >
                                <textarea
                                  rows={3}
                                  maxLength={COMMENT_MAX}
                                  value={commentDraft}
                                  onChange={(e) =>
                                    setCommentDraft(e.target.value)
                                  }
                                  placeholder="학부모 주간 리포트에 전달할 코멘트를 적어 주세요 (최대 300자)"
                                  className="w-full rounded-xl border border-transparent bg-gray-100 px-2.5 py-1.5 text-xs text-gray-900 outline-none focus:border-blue-500 focus:bg-white"
                                />
                                <div className="flex items-center justify-between gap-2">
                                  <span className="text-[11px] text-gray-600">
                                    {charLength(commentDraft)}/{COMMENT_MAX}자
                                  </span>
                                  <div className="flex gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setCommentError(null);
                                        setEditingStudentId(null);
                                      }}
                                      className="rounded-lg bg-gray-100 px-2.5 py-1 text-xs text-gray-700 transition hover:bg-gray-200"
                                    >
                                      취소
                                    </button>
                                    <button
                                      type="submit"
                                      disabled={savingComment}
                                      className="rounded-lg bg-blue-500 px-2.5 py-1 text-xs font-semibold text-white transition hover:bg-blue-600 disabled:opacity-50"
                                    >
                                      {savingComment ? "저장 중…" : "저장"}
                                    </button>
                                  </div>
                                </div>
                                {commentError && (
                                  <p
                                    role="alert"
                                    className="text-xs text-red-600"
                                  >
                                    {commentError}
                                  </p>
                                )}
                              </form>
                            ) : (
                              <div className="space-y-1.5">
                                {savedComment && (
                                  <p className="whitespace-pre-wrap rounded-lg bg-gray-50 px-2.5 py-1.5 text-xs text-gray-800">
                                    {savedComment.comment}
                                  </p>
                                )}
                                <div className="flex flex-wrap items-center gap-2">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleStartEditComment(student.student_id)
                                    }
                                    className="rounded-lg bg-gray-100 px-2.5 py-1 text-xs font-medium text-gray-700 transition hover:bg-gray-200"
                                  >
                                    {savedComment
                                      ? "코멘트 수정"
                                      : "코멘트 작성"}
                                  </button>
                                  {savedNoticeId === student.student_id && (
                                    <span className="text-[11px] font-medium text-emerald-700">
                                      저장됨
                                    </span>
                                  )}
                                  {savedComment && (
                                    <span className="text-[11px] text-gray-500">
                                      {formatDateTimeKst(
                                        savedComment.updated_at,
                                      )}
                                    </span>
                                  )}
                                </div>
                              </div>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      ) : null}

      {/* T2-03 학생 상세 팝업 (계획·회고 내용, AI 대화 원문 없음) */}
      {selectedStudent && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`${selectedStudent.name} 학생 기록`}
          onClick={(e) => {
            if (e.target === e.currentTarget) handleCloseDetail();
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
        >
          <div className="max-h-[85vh] w-full max-w-lg space-y-4 overflow-y-auto rounded-3xl bg-white p-6 shadow-lg">
            {/* #116 머리줄('닫기')을 스크롤 영역 위에 붙여 내용이 길어도 닫을 수 있게 함 */}
            <div className="sticky -top-6 z-10 -mx-6 -mt-6 flex items-center justify-between gap-2 border-b border-gray-100 bg-white px-6 pb-3 pt-6">
              <div>
                <h2 className="text-lg font-bold text-gray-900">
                  {selectedStudent.name} 학생 기록
                </h2>
                <p className="text-xs text-gray-600">
                  계획과 회고 내용만 표시돼요 (AI 대화 원문 비공개).
                </p>
              </div>
              <button
                type="button"
                onClick={handleCloseDetail}
                className="shrink-0 whitespace-nowrap rounded-xl bg-gray-100 px-3 py-1 text-xs font-medium text-gray-700 transition hover:bg-gray-200"
              >
                닫기
              </button>
            </div>

            {detailLoading ? (
              <p className="py-6 text-center text-sm text-gray-600">
                학생 기록을 불러오는 중이에요…
              </p>
            ) : detailError ? (
              <p
                role="alert"
                className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
              >
                {detailError}
              </p>
            ) : detail ? (
              <div className="space-y-4 text-sm">
                <div className="space-y-2">
                  <h3 className="text-sm font-bold text-gray-900">계획</h3>
                  {detail.plans.length === 0 ? (
                    <p className="rounded-xl bg-gray-50 p-3 text-xs text-gray-600">
                      등록된 계획이 없어요.
                    </p>
                  ) : (
                    <ul className="space-y-1.5">
                      {detail.plans.map((plan, idx) => (
                        <li
                          key={`${plan.plan_date}-${idx}`}
                          className="flex items-start justify-between gap-3 rounded-xl bg-gray-50 px-3 py-2 text-xs"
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
                </div>

                <div className="space-y-2">
                  <h3 className="text-sm font-bold text-gray-900">회고</h3>
                  {!detail.reflection ? (
                    <p className="rounded-xl bg-gray-50 p-3 text-xs text-gray-600">
                      작성한 회고가 없어요.
                    </p>
                  ) : (
                    <div className="space-y-2 rounded-xl bg-gray-50 p-3.5 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-gray-600">
                          계획 실행 정도
                        </span>
                        <span className="font-semibold text-gray-900">
                          {detail.reflection.execution !== null
                            ? EXECUTION_LABEL[detail.reflection.execution]
                            : "숙제 없음"}
                        </span>
                      </div>

                      <div>
                        <span className="font-semibold text-gray-600">
                          헷갈린 곳
                        </span>
                        {detail.reflection.confused_points.length > 0 ? (
                          <div className="mt-1 flex flex-wrap gap-1.5">
                            {detail.reflection.confused_points.map((point) => (
                              <span
                                key={point}
                                className="rounded-full bg-violet-100 px-2 py-0.5 text-[11px] font-medium text-violet-800"
                              >
                                {point}
                              </span>
                            ))}
                          </div>
                        ) : (
                          <p className="mt-0.5 text-gray-700">없음</p>
                        )}
                        {detail.reflection.confused_note && (
                          <p className="mt-1.5 whitespace-pre-wrap rounded-xl bg-gray-50 p-2 text-gray-800">
                            {detail.reflection.confused_note}
                          </p>
                        )}
                      </div>

                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-gray-600">
                          이해도
                        </span>
                        <span className="font-bold text-gray-900">
                          {detail.reflection.understanding} / 5점
                        </span>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            ) : null}
          </div>
        </div>
      )}
    </main>
  );
}
