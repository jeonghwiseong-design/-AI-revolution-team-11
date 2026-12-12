"use client";

// 복습 대화 보기 (기록 보기 & S4-05 공용, 읽기 전용). 담당: 희찬
// 기능 명세서 COM-06, S3-04~08, S4-05, 6장(AI-05 요약·막힌 개념은 저장용이라 표시하지 않음), 아키텍처 명세서 4장·8장.
// S3 대화·힌트·풀이에는 AiBadge(variant="ai")를 붙입니다.

import { useEffect } from "react";
import AiBadge from "@/components/AiBadge";
import type { LessonHistory } from "@/lib/db/student";
import { formatKstDay, formatKstTime, toKstDate } from "@/lib/utils/time";
import type { Problem, ReviewMessage } from "@/types/database";

export interface ReviewHistoryProps {
  /** getLessonHistory()의 review 데이터 (끝내지 못하고 마감된 복습 포함, 복습을 시작하지 않았으면 null) */
  review: LessonHistory["review"];
  /** S4-05 팝업에서 닫을 때 호출. 전달하면 닫기 버튼을 표시함 */
  onClose?: () => void;
  /** true이면 모달 팝업으로 렌더링 (S4-05) */
  modal?: boolean;
  /** 상단 제목 (기본값: '복습 대화 보기') */
  title?: string;
}

function formatKstDateTime(iso: string): string {
  const day = toKstDate(new Date(iso));
  return `${formatKstDay(day)} ${formatKstTime(iso)}`;
}

function ProblemCard({
  index,
  problem,
  hints,
  solution,
}: {
  index: number;
  problem: Problem & { image_url: string };
  hints: ReviewMessage[];
  solution: ReviewMessage | null;
}) {
  return (
    <div className="space-y-3 rounded-2xl bg-white p-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 className="text-sm font-semibold text-gray-900">
          문제 {index + 1}
        </h4>
        <div className="flex items-center gap-2 text-xs text-gray-600">
          <span>힌트 {problem.hints_used}/3</span>
          <span>·</span>
          <span>{problem.solution_viewed ? "풀이 확인함" : "풀이 미확인"}</span>
        </div>
      </div>

      {problem.image_url && (
        <div className="overflow-hidden rounded-lg border border-gray-200 bg-gray-50">
          {/* Storage 서명 URL(비공개 버킷, 1시간 유효)을 그대로 표시 */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={problem.image_url}
            alt={`문제 ${index + 1} 사진`}
            className="max-h-72 w-full object-contain"
          />
        </div>
      )}

      {/* 단계별 힌트 (S3-05, AI 표시) */}
      {hints.length > 0 && (
        <div className="space-y-2">
          <p className="text-xs font-semibold text-gray-700">단계별 힌트</p>
          <ul className="space-y-2">
            {hints.map((hint, hIdx) => (
              <li
                key={hint.id}
                className="rounded-lg border border-violet-100 bg-violet-50/50 p-2.5 text-sm text-gray-800"
              >
                <div className="mb-1 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <AiBadge variant="ai" />
                    <span className="text-xs font-semibold text-violet-800">
                      힌트 {hIdx + 1}단계
                    </span>
                  </div>
                  <span className="text-[11px] text-gray-600">
                    {formatKstTime(hint.created_at)}
                  </span>
                </div>
                <p className="whitespace-pre-wrap leading-relaxed">
                  {hint.content}
                </p>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* 전체 풀이 (S3-06, AI 표시) */}
      {solution && (
        <div className="space-y-2">
          <p className="text-xs font-semibold text-gray-700">전체 풀이</p>
          <div className="rounded-lg border border-violet-200 bg-violet-50 p-3 text-sm text-gray-800">
            <div className="mb-1 flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <AiBadge variant="ai" />
                <span className="text-xs font-semibold text-violet-800">
                  풀이
                </span>
              </div>
              <span className="text-[11px] text-gray-600">
                {formatKstTime(solution.created_at)}
              </span>
            </div>
            <p className="whitespace-pre-wrap leading-relaxed">
              {solution.content}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

function ReviewHistoryBody({
  review,
  onClose,
  title = "복습 대화 보기",
}: Omit<ReviewHistoryProps, "modal">) {
  const chatMessages = review
    ? review.messages.filter((m) => m.kind === "chat")
    : [];

  // 힌트·풀이 메시지를 problem_id별로 묶음
  const problemMessageMap = new Map<
    string,
    { hints: ReviewMessage[]; solution: ReviewMessage | null }
  >();
  if (review) {
    for (const msg of review.messages) {
      if (!msg.problem_id) continue;
      if (msg.kind !== "hint" && msg.kind !== "solution") continue;
      const entry = problemMessageMap.get(msg.problem_id) ?? {
        hints: [],
        solution: null,
      };
      if (msg.kind === "hint") entry.hints.push(msg);
      if (msg.kind === "solution") entry.solution = msg;
      problemMessageMap.set(msg.problem_id, entry);
    }
  }

  return (
    <section
      aria-label={title}
      className="w-full space-y-5 rounded-3xl bg-white p-4 sm:p-5"
    >
      {/* 상단 제목 + 읽기 전용 안내 + 닫기(S4-05) */}
      {/* #116 팝업(onClose 있음)에서는 머리줄을 스크롤 영역 위에 붙여 '닫기'가 스크롤로 사라지지 않게 함 */}
      <div
        className={`flex items-center justify-between gap-2 border-b border-gray-100 pb-3 ${
          onClose
            ? "sticky top-0 z-10 -mx-4 -mt-4 bg-white px-4 pt-4 sm:-mx-5 sm:-mt-5 sm:px-5 sm:pt-5"
            : ""
        }`}
      >
        <div className="flex items-center gap-2">
          <h2 className="text-base font-bold text-gray-900">{title}</h2>
          <span className="rounded bg-gray-100 px-2 py-0.5 text-xs font-medium text-gray-600">
            읽기 전용
          </span>
        </div>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="shrink-0 whitespace-nowrap rounded-xl bg-gray-100 px-3 py-1 text-xs font-medium text-gray-700 transition hover:bg-gray-200"
          >
            닫기
          </button>
        )}
      </div>

      {!review ? (
        <p className="rounded-xl bg-gray-50 p-4 text-center text-sm text-gray-600">
          복습 기록이 없어요
        </p>
      ) : (
        <>
          {/* 복습 상태 (AI-05 요약·막힌 개념은 저장용이므로 학생에게 표시하지 않음) */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-gray-50 px-3.5 py-2.5 text-sm">
            <span className="text-xs font-semibold text-gray-600">
              복습 상태
            </span>
            <span className="text-xs font-medium text-gray-800">
              {review.session.ended_at
                ? `${formatKstDateTime(review.session.ended_at)} 완료`
                : "마감"}
            </span>
          </div>

          {/* 정리 대화 · 자유 질문 (S3-02, S3-03, S3-09) */}
          {chatMessages.length > 0 && (
            <div className="space-y-2.5">
              <h3 className="text-sm font-semibold text-gray-900">복습 대화</h3>
              <ul className="space-y-2">
                {chatMessages.map((msg) => {
                  const isAi = msg.sender === "ai";
                  return (
                    <li
                      key={msg.id}
                      className={`flex flex-col ${
                        isAi ? "items-start" : "items-end"
                      }`}
                    >
                      <div
                        className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-sm ${
                          isAi
                            ? "border border-gray-200 bg-gray-50 text-gray-900"
                            : "bg-blue-500 text-white"
                        }`}
                      >
                        <div className="mb-1 flex items-center gap-1.5">
                          {isAi ? (
                            <AiBadge variant="ai" />
                          ) : (
                            <span className="text-[11px] font-semibold text-blue-100">
                              나
                            </span>
                          )}
                          <span
                            className={`text-[11px] ${
                              isAi ? "text-gray-600" : "text-blue-100"
                            }`}
                          >
                            {formatKstTime(msg.created_at)}
                          </span>
                        </div>
                        <p className="whitespace-pre-wrap leading-relaxed">
                          {msg.content}
                        </p>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}

          {/* 막힌 문제 · 단계별 힌트 · 전체 풀이 (S3-04, S3-05, S3-06) */}
          {review.problems.length > 0 && (
            <div className="space-y-2.5">
              <h3 className="text-sm font-semibold text-gray-900">
                막힌 문제·힌트·풀이
              </h3>
              <div className="space-y-3">
                {review.problems.map((problem, idx) => {
                  const matched = problemMessageMap.get(problem.id);
                  return (
                    <ProblemCard
                      key={problem.id}
                      index={idx}
                      problem={problem}
                      hints={matched?.hints ?? []}
                      solution={matched?.solution ?? null}
                    />
                  );
                })}
              </div>
            </div>
          )}
        </>
      )}
    </section>
  );
}

export default function ReviewHistory({
  modal = false,
  onClose,
  ...rest
}: ReviewHistoryProps) {
  useEffect(() => {
    if (!modal || !onClose) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose?.();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [modal, onClose]);

  if (!modal) {
    return <ReviewHistoryBody onClose={onClose} {...rest} />;
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={rest.title ?? "복습 대화 보기"}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-0 sm:items-center sm:p-4"
    >
      <div className="max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-t-2xl sm:rounded-2xl">
        <ReviewHistoryBody onClose={onClose} {...rest} />
      </div>
    </div>
  );
}
