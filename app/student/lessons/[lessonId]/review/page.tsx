"use client";

// S3 복습. 담당: 희찬 (기능 명세서 S3-01~09, COM-06, 통일 명세서 4장·8장)
// 데이터는 @/lib/db(getLessonForStudent, openReview, createProblem, getLessonHistory)와
// /api/ai/review, /api/ai/hint, /api/ai/solution, /api/review/end만 사용합니다.
// S3-01: 수업 날짜·주제만 표시하며 수업 내용(content)과 강조 포인트(points)는 노출하지 않습니다.

import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import AiBadge from "@/components/AiBadge";
import type { ApiResponse } from "@/lib/api/response";
import {
  createProblem,
  getLessonForStudent,
  getLessonHistory,
  openReview,
} from "@/lib/db";
import { formatKstDay, formatKstTime } from "@/lib/utils/time";
import type {
  LessonForStudent,
  Problem,
  ReviewMessage,
  ReviewSession,
} from "@/types/database";

const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = new Set(["image/jpeg", "image/png"]);

export default function StudentReviewPage() {
  const params = useParams<{ lessonId: string }>();
  const router = useRouter();
  const lessonId = params.lessonId;

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [lesson, setLesson] = useState<LessonForStudent | null>(null);
  const [session, setSession] = useState<ReviewSession | null>(null);
  const [messages, setMessages] = useState<ReviewMessage[]>([]);
  const [problems, setProblems] = useState<Problem[]>([]);
  const [imageUrls, setImageUrls] = useState<Record<string, string>>({});

  // 정리 대화·자유 질문 입력 상태
  const [chatInput, setChatInput] = useState("");
  const [sendingChat, setSendingChat] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);

  // 문제 사진 업로드, 힌트, 풀이, 복습 끝내기 상태
  const [uploading, setUploading] = useState(false);
  const [problemError, setProblemError] = useState<string | null>(null);
  const [hintLoadingId, setHintLoadingId] = useState<string | null>(null);
  const [solutionLoadingId, setSolutionLoadingId] = useState<string | null>(
    null,
  );
  const [ending, setEnding] = useState(false);
  const [endError, setEndError] = useState<string | null>(null);

  const initialAskedSessionRef = useRef<string | null>(null);
  const objectUrlsRef = useRef<string[]>([]);

  useEffect(() => {
    const urls = objectUrlsRef.current;
    return () => {
      for (const url of urls) {
        URL.revokeObjectURL(url);
      }
    };
  }, []);

  useEffect(() => {
    let active = true;

    async function load() {
      try {
        const [lessonData, opened] = await Promise.all([
          getLessonForStudent(lessonId),
          openReview(lessonId),
        ]);
        if (!active) return;

        setLesson(lessonData);
        setSession(opened.session);
        setMessages(opened.messages);
        setProblems(opened.problems);
        setLoading(false);

        // S3-07 이어하기 시 기존 문제 사진 서명 URL 조회
        if (opened.problems.length > 0) {
          getLessonHistory(lessonId)
            .then((history) => {
              if (!active || !history.review) return;
              const nextUrls: Record<string, string> = {};
              for (const p of history.review.problems) {
                if (p.image_url) nextUrls[p.id] = p.image_url;
              }
              setImageUrls((prev) => ({ ...nextUrls, ...prev }));
            })
            .catch(() => {
              // 사진 URL 조회 실패가 복습 진행을 막지 않도록 함
            });
        }

        // 끝내지 않은 복습에 대화가 하나도 없으면 AI의 첫 정리 질문(S3-02)을 받아 옴
        const hasChat = opened.messages.some((m) => m.kind === "chat");
        if (
          !opened.session.ended_at &&
          !hasChat &&
          initialAskedSessionRef.current !== opened.session.id
        ) {
          initialAskedSessionRef.current = opened.session.id;
          setSendingChat(true);
          try {
            const res = await fetch("/api/ai/review", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ session_id: opened.session.id }),
            });
            const body = (await res.json()) as ApiResponse<{ reply: string }>;
            if (!active) return;

            if (!res.ok || !body.ok) {
              setChatError(
                body.ok ? "AI 첫 질문을 불러오지 못했어요" : body.error.message,
              );
            } else {
              setMessages((prev) => [
                ...prev,
                {
                  id: crypto.randomUUID(),
                  session_id: opened.session.id,
                  sender: "ai",
                  kind: "chat",
                  problem_id: null,
                  content: body.data.reply,
                  created_at: new Date().toISOString(),
                },
              ]);
            }
          } catch {
            if (!active) return;
            setChatError("AI 첫 질문을 불러오지 못했어요. 다시 시도해 주세요");
          } finally {
            if (active) setSendingChat(false);
          }
        }
      } catch (e) {
        if (!active) return;
        setLoadError(
          e instanceof Error ? e.message : "복습 화면을 열지 못했어요",
        );
        setLoading(false);
      }
    }

    load();
    return () => {
      active = false;
    };
  }, [lessonId]);

  const chatMessages = messages.filter((m) => m.kind === "chat");
  const hasStudentReply = chatMessages.some((m) => m.sender === "student");
  const isAlreadyEnded = session?.ended_at !== null && session?.ended_at !== undefined;

  async function handleRetryInitialQuestion() {
    if (!session) return;
    setChatError(null);
    setSendingChat(true);
    try {
      const res = await fetch("/api/ai/review", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ session_id: session.id }),
      });
      const body = (await res.json()) as ApiResponse<{ reply: string }>;
      if (!res.ok || !body.ok) {
        setChatError(
          body.ok ? "AI 질문을 불러오지 못했어요" : body.error.message,
        );
        return;
      }
      setMessages((prev) => [
        ...prev,
        {
          id: crypto.randomUUID(),
          session_id: session.id,
          sender: "ai",
          kind: "chat",
          problem_id: null,
          content: body.data.reply,
          created_at: new Date().toISOString(),
        },
      ]);
    } catch {
      setChatError("AI 질문을 불러오지 못했어요. 잠시 후 다시 시도해 주세요");
    } finally {
      setSendingChat(false);
    }
  }

  // S3-02·03 정리 답변 및 S3-09 자유 질문 전송 (AI 첫 질문이 도착하기 전에는 전송 불가)
  async function handleSendChat(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!session || isAlreadyEnded || chatMessages.length === 0) return;

    const trimmed = chatInput.trim();
    if (!trimmed) {
      setChatError("메시지를 입력해 주세요");
      return;
    }

    setChatError(null);
    setSendingChat(true);
    try {
      const res = await fetch("/api/ai/review", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ session_id: session.id, message: trimmed }),
      });
      const body = (await res.json()) as ApiResponse<{ reply: string }>;
      if (!res.ok || !body.ok) {
        setChatError(
          body.ok ? "메시지를 보내지 못했어요" : body.error.message,
        );
        return;
      }

      const nowIso = new Date().toISOString();
      setMessages((prev) => [
        ...prev,
        {
          id: crypto.randomUUID(),
          session_id: session.id,
          sender: "student",
          kind: "chat",
          problem_id: null,
          content: trimmed,
          created_at: nowIso,
        },
        {
          id: crypto.randomUUID(),
          session_id: session.id,
          sender: "ai",
          kind: "chat",
          problem_id: null,
          content: body.data.reply,
          created_at: nowIso,
        },
      ]);
      setChatInput("");
    } catch {
      setChatError("메시지를 보내지 못했어요. 잠시 후 다시 시도해 주세요");
    } finally {
      setSendingChat(false);
    }
  }

  // S3-04 막힌 문제 사진 올리기 (jpg·png, 10MB 이하, 여러 개 가능)
  async function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !session || isAlreadyEnded) return;

    setProblemError(null);
    if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
      setProblemError("jpg·png 사진만 올릴 수 있어요");
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      setProblemError("사진은 10MB 이하만 올릴 수 있어요");
      return;
    }

    setUploading(true);
    try {
      const created = await createProblem(session.id, file);
      const previewUrl = URL.createObjectURL(file);
      objectUrlsRef.current.push(previewUrl);
      setImageUrls((prev) => ({ ...prev, [created.id]: previewUrl }));
      setProblems((prev) => [...prev, created]);
    } catch (err) {
      setProblemError(
        err instanceof Error ? err.message : "문제 사진을 올리지 못했어요",
      );
    } finally {
      setUploading(false);
    }
  }

  // S3-05 단계별 힌트 (문제마다 1~3단계 순차 확인)
  async function handleRequestHint(problem: Problem) {
    if (!session || isAlreadyEnded || problem.hints_used >= 3) return;
    setProblemError(null);
    setHintLoadingId(problem.id);

    try {
      const res = await fetch("/api/ai/hint", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ problem_id: problem.id }),
      });
      const body = (await res.json()) as ApiResponse<{
        level: 1 | 2 | 3;
        hint: string;
      }>;
      if (!res.ok || !body.ok) {
        setProblemError(
          body.ok ? "힌트를 불러오지 못했어요" : body.error.message,
        );
        return;
      }

      setProblems((prev) =>
        prev.map((p) =>
          p.id === problem.id ? { ...p, hints_used: body.data.level } : p,
        ),
      );
      setMessages((prev) => [
        ...prev,
        {
          id: crypto.randomUUID(),
          session_id: session.id,
          sender: "ai",
          kind: "hint",
          problem_id: problem.id,
          content: body.data.hint,
          created_at: new Date().toISOString(),
        },
      ]);
    } catch {
      setProblemError("힌트를 불러오지 못했어요. 잠시 후 다시 시도해 주세요");
    } finally {
      setHintLoadingId(null);
    }
  }

  // S3-06 전체 풀이 (그 문제의 힌트 3단계를 모두 본 뒤에만 열림)
  async function handleRequestSolution(problem: Problem) {
    if (!session || isAlreadyEnded || problem.hints_used < 3) return;
    setProblemError(null);
    setSolutionLoadingId(problem.id);

    try {
      const res = await fetch("/api/ai/solution", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ problem_id: problem.id }),
      });
      const body = (await res.json()) as ApiResponse<{ solution: string }>;
      if (!res.ok || !body.ok) {
        setProblemError(
          body.ok ? "풀이를 불러오지 못했어요" : body.error.message,
        );
        return;
      }

      setProblems((prev) =>
        prev.map((p) =>
          p.id === problem.id ? { ...p, solution_viewed: true } : p,
        ),
      );
      setMessages((prev) => {
        const exists = prev.some(
          (m) => m.problem_id === problem.id && m.kind === "solution",
        );
        if (exists) return prev;
        return [
          ...prev,
          {
            id: crypto.randomUUID(),
            session_id: session.id,
            sender: "ai",
            kind: "solution",
            problem_id: problem.id,
            content: body.data.solution,
            created_at: new Date().toISOString(),
          },
        ];
      });
    } catch {
      setProblemError("풀이를 불러오지 못했어요. 잠시 후 다시 시도해 주세요");
    } finally {
      setSolutionLoadingId(null);
    }
  }

  // S3-08 복습 끝내기 (정리 질문에 1번 이상 답변 시 활성화, 완료 후 S0으로 이동)
  async function handleEndReview() {
    if (!session || !hasStudentReply || isAlreadyEnded || ending) return;
    setEndError(null);
    setEnding(true);

    try {
      const res = await fetch("/api/review/end", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ session_id: session.id }),
      });
      const body = (await res.json()) as ApiResponse<{ ok: true }>;
      if (!res.ok || !body.ok) {
        setEndError(
          body.ok ? "복습을 끝내지 못했어요" : body.error.message,
        );
        setEnding(false);
        return;
      }

      // 성공 시 화면 전환이 끝날 때까지 비활성화 상태를 유지해 중복 클릭 방지
      router.replace("/student");
      router.refresh();
    } catch {
      setEndError("복습을 끝내지 못했어요. 잠시 후 다시 시도해 주세요");
      setEnding(false);
    }
  }

  return (
    <main className="mx-auto w-full max-w-2xl space-y-5 px-4 py-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <Link
            href="/student"
            className="text-xs font-medium text-gray-500 hover:text-gray-800"
          >
            ← 내 수업 달력
          </Link>
          <h1 className="mt-1 text-xl font-bold text-gray-900">AI 복습</h1>
        </div>

        {/* S3-08 복습 끝내기 버튼 */}
        {!loading && !loadError && session && !isAlreadyEnded && (
          <button
            type="button"
            disabled={!hasStudentReply || ending}
            onClick={handleEndReview}
            className="rounded-lg bg-gray-900 px-4 py-2 text-sm font-semibold text-white transition hover:bg-gray-800 disabled:cursor-not-allowed disabled:bg-gray-200 disabled:text-gray-500"
          >
            {ending ? "마치는 중…" : "복습 끝내기"}
          </button>
        )}
      </div>

      {loading ? (
        <div className="rounded-2xl border border-gray-200 bg-white p-6 text-center text-sm text-gray-500">
          복습을 준비하는 중이에요…
        </div>
      ) : loadError ? (
        <p
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          {loadError}
        </p>
      ) : (
        <>
          {/* S3-01 상단 수업 정보 (수업 날짜·주제만 표시) */}
          {lesson && (
            <section className="rounded-2xl border border-gray-200 bg-white p-4">
              <p className="text-xs font-medium text-gray-500">
                {formatKstDay(lesson.lesson_date)}
              </p>
              <h2 className="mt-1 text-base font-bold text-gray-900">
                {lesson.topic}
              </h2>
            </section>
          )}

          {isAlreadyEnded && (
            <section className="space-y-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
              <p className="font-semibold">이미 끝낸 복습이에요.</p>
              <div className="flex flex-wrap gap-2">
                <Link
                  href={`/student/lessons/${lessonId}/reflect`}
                  className="rounded-lg bg-gray-900 px-3.5 py-2 text-xs font-semibold text-white"
                >
                  회고하러 가기
                </Link>
                <Link
                  href={`/student/lessons/${lessonId}/history`}
                  className="rounded-lg border border-gray-300 bg-white px-3.5 py-2 text-xs font-semibold text-gray-800"
                >
                  기록 보기
                </Link>
              </div>
            </section>
          )}

          {endError && (
            <p
              role="alert"
              className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
            >
              {endError}
            </p>
          )}

          {/* S3-02·03 정리 대화 & S3-09 자유 질문 */}
          <section className="space-y-3 rounded-2xl border border-gray-200 bg-white p-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <AiBadge variant="ai" />
                <h2 className="text-sm font-bold text-gray-900">
                  정리 대화·자유 질문
                </h2>
              </div>
              {!hasStudentReply && !isAlreadyEnded && (
                <span className="text-xs text-gray-500">
                  정리 질문에 1번 이상 답하면 복습 끝내기가 켜져요
                </span>
              )}
            </div>

            <div className="space-y-2.5 rounded-xl bg-gray-50 p-3">
              {chatMessages.length === 0 && sendingChat ? (
                <p className="py-4 text-center text-sm text-gray-500">
                  AI가 오늘 복습 질문을 준비하고 있어요…
                </p>
              ) : (
                <ul className="space-y-2.5">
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
                              ? "border border-gray-200 bg-white text-gray-900"
                              : "bg-gray-900 text-white"
                          }`}
                        >
                          <div className="mb-1 flex items-center gap-1.5">
                            {isAi ? (
                              <AiBadge variant="ai" />
                            ) : (
                              <span className="text-[11px] font-semibold text-gray-300">
                                나
                              </span>
                            )}
                            <span
                              className={`text-[11px] ${
                                isAi ? "text-gray-400" : "text-gray-300"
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
              )}

              {sendingChat && chatMessages.length > 0 && (
                <p className="text-xs text-gray-500">AI가 답을 생각하고 있어요…</p>
              )}
            </div>

            {chatError && (
              <div
                role="alert"
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700"
              >
                <span>{chatError}</span>
                {chatMessages.length === 0 && !isAlreadyEnded && (
                  <button
                    type="button"
                    onClick={handleRetryInitialQuestion}
                    className="rounded border border-red-300 bg-white px-2 py-0.5 font-semibold text-red-800"
                  >
                    다시 시도
                  </button>
                )}
              </div>
            )}

            {!isAlreadyEnded && chatMessages.length > 0 && (
              <form onSubmit={handleSendChat} className="flex gap-2">
                <input
                  type="text"
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  disabled={sendingChat}
                  placeholder="배운 내용 답변이나 궁금한 점을 자유롭게 입력해 주세요"
                  className="flex-1 rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 outline-none focus:border-gray-900 disabled:bg-gray-100"
                />
                <button
                  type="submit"
                  disabled={sendingChat || !chatInput.trim()}
                  className="shrink-0 rounded-lg bg-gray-900 px-4 py-2 text-sm font-semibold text-white transition hover:bg-gray-800 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  보내기
                </button>
              </form>
            )}
          </section>

          {/* S3-04 막힌 문제 사진 + S3-05 힌트 + S3-06 풀이 */}
          <section className="space-y-4 rounded-2xl border border-gray-200 bg-white p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-bold text-gray-900">
                  막힌 문제 올리기
                </h2>
                <p className="mt-0.5 text-xs text-gray-500">
                  jpg·png 사진, 파일당 10MB 이하 (0개~여러 개 가능)
                </p>
              </div>

              {!isAlreadyEnded && (
                <label className="cursor-pointer rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-xs font-semibold text-gray-800 hover:bg-gray-50">
                  {uploading ? "올리는 중…" : "+ 문제 사진 올리기"}
                  <input
                    type="file"
                    accept="image/jpeg,image/png,.jpg,.jpeg,.png"
                    disabled={uploading}
                    onChange={handleFileChange}
                    className="hidden"
                  />
                </label>
              )}
            </div>

            {problemError && (
              <p
                role="alert"
                className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700"
              >
                {problemError}
              </p>
            )}

            {problems.length > 0 && (
              <div className="space-y-4">
                {problems.map((problem, idx) => {
                  const problemHints = messages.filter(
                    (m) => m.problem_id === problem.id && m.kind === "hint",
                  );
                  const problemSolution =
                    messages.find(
                      (m) =>
                        m.problem_id === problem.id && m.kind === "solution",
                    ) ?? null;
                  const imageUrl = imageUrls[problem.id];
                  const isLoadingHint = hintLoadingId === problem.id;
                  const isLoadingSolution = solutionLoadingId === problem.id;
                  const canViewHint =
                    !isAlreadyEnded &&
                    problem.hints_used < 3 &&
                    !isLoadingHint;
                  const canViewSolution =
                    !isAlreadyEnded &&
                    problem.hints_used >= 3 &&
                    !problem.solution_viewed &&
                    !isLoadingSolution;

                  return (
                    <article
                      key={problem.id}
                      className="space-y-3 rounded-xl border border-gray-200 bg-gray-50 p-3.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-sm font-bold text-gray-900">
                          문제 {idx + 1}
                        </h3>
                        <span className="text-xs font-medium text-gray-600">
                          힌트 {problem.hints_used}/3
                        </span>
                      </div>

                      {imageUrl && (
                        <div className="overflow-hidden rounded-lg border border-gray-200 bg-white">
                          {/* Storage 서명 URL 또는 방금 올린 파일의 object URL 표시 */}
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={imageUrl}
                            alt={`문제 ${idx + 1} 사진`}
                            className="max-h-72 w-full object-contain"
                          />
                        </div>
                      )}

                      {/* 단계별 힌트 목록 (AI 표시) */}
                      {problemHints.length > 0 && (
                        <ul className="space-y-2">
                          {problemHints.map((hint, hIdx) => (
                            <li
                              key={hint.id}
                              className="rounded-lg border border-violet-100 bg-white p-3 text-sm text-gray-800"
                            >
                              <div className="mb-1 flex items-center gap-1.5">
                                <AiBadge variant="ai" />
                                <span className="text-xs font-semibold text-violet-800">
                                  힌트 {hIdx + 1}단계
                                </span>
                              </div>
                              <p className="whitespace-pre-wrap leading-relaxed">
                                {hint.content}
                              </p>
                            </li>
                          ))}
                        </ul>
                      )}

                      {/* 전체 풀이 (AI 표시) */}
                      {problemSolution && (
                        <div className="rounded-lg border border-violet-200 bg-violet-50 p-3 text-sm text-gray-800">
                          <div className="mb-1 flex items-center gap-1.5">
                            <AiBadge variant="ai" />
                            <span className="text-xs font-semibold text-violet-800">
                              전체 풀이
                            </span>
                          </div>
                          <p className="whitespace-pre-wrap leading-relaxed">
                            {problemSolution.content}
                          </p>
                        </div>
                      )}

                      {/* 힌트 보기 & 풀이 보기 버튼 */}
                      {!isAlreadyEnded && (
                        <div className="flex flex-wrap items-center gap-2 pt-1">
                          <button
                            type="button"
                            disabled={!canViewHint}
                            onClick={() => handleRequestHint(problem)}
                            className="rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-xs font-semibold text-gray-800 transition hover:bg-gray-100 disabled:cursor-not-allowed disabled:bg-gray-100 disabled:text-gray-400"
                          >
                            {isLoadingHint
                              ? "힌트 만드는 중…"
                              : problem.hints_used >= 3
                                ? "힌트 3단계 완료"
                                : `힌트 보기 (${problem.hints_used + 1}/3)`}
                          </button>

                          <button
                            type="button"
                            disabled={!canViewSolution}
                            onClick={() => handleRequestSolution(problem)}
                            className="rounded-lg bg-violet-700 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-violet-800 disabled:cursor-not-allowed disabled:bg-gray-200 disabled:text-gray-500"
                          >
                            {isLoadingSolution
                              ? "풀이 만드는 중…"
                              : problem.solution_viewed
                                ? "풀이 확인함"
                                : "풀이 보기"}
                          </button>

                          {problem.hints_used < 3 && (
                            <span className="text-[11px] text-gray-500">
                              힌트 3단계를 모두 보면 풀이 보기가 열려요
                            </span>
                          )}
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        </>
      )}
    </main>
  );
}
