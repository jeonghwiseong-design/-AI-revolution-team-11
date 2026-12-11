"use client";

// T1 수업 기록 입력·수정. 담당: 희찬 (기능 명세서 T1-01~05, 통일 명세서 4장·8장·10장)
// 데이터는 @/lib/db(getMyClasses, getLessonRecord, saveLessonRecord)만, 날짜·시간 표시는 @/lib/utils/time만 사용합니다.

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { getLessonRecord, getMyClasses, saveLessonRecord } from "@/lib/db";
import { formatKstDay, formatKstTime, weekdayOf } from "@/lib/utils/time";
import type { Lesson } from "@/types/database";

const TOPIC_MAX = 40;
const CONTENT_MAX = 300;
const POINT_MAX = 20;

const charLength = (s: string) => [...s].length;

interface LessonMeta {
  className: string;
  timeRange: string;
}

export default function TeacherRecordPage() {
  const params = useParams<{ classId: string; date: string }>();
  const classId = params.classId;
  const lessonDate = params.date;

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [meta, setMeta] = useState<LessonMeta | null>(null);
  const [savedLesson, setSavedLesson] = useState<Lesson | null>(null);

  // T1-02~04 입력 상태
  const [topic, setTopic] = useState("");
  const [content, setContent] = useState("");
  const [noHomework, setNoHomework] = useState(false);
  const [homework, setHomework] = useState("");
  const [points, setPoints] = useState<string[]>([""]);

  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saveSuccess, setSaveSuccess] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    async function load() {
      try {
        const [classes, existing] = await Promise.all([
          getMyClasses(),
          getLessonRecord(classId, lessonDate),
        ]);
        if (!active) return;

        const targetClass = classes.find((c) => c.id === classId);
        if (!targetClass) {
          setLoadError("해당 반 정보를 찾을 수 없어요");
          return;
        }

        const schedule = targetClass.schedules.find(
          (s) => s.weekday === weekdayOf(lessonDate),
        );
        const timeRange = existing
          ? `${formatKstTime(existing.starts_at)}~${formatKstTime(existing.ends_at)}`
          : schedule
            ? `${schedule.start_time.slice(0, 5)}~${schedule.end_time.slice(0, 5)}`
            : "";

        if (!timeRange) {
          setLoadError("해당 날짜의 수업 시간표 정보를 찾을 수 없어요");
          return;
        }

        setMeta({ className: targetClass.name, timeRange });

        // T1-05: 이미 기록이 있으면 기존 값을 채워 수정 상태로 열림
        if (existing) {
          setSavedLesson(existing);
          setTopic(existing.topic);
          setContent(existing.content ?? "");
          setNoHomework(existing.homework === null);
          setHomework(existing.homework ?? "");
          setPoints(existing.points.length > 0 ? existing.points : [""]);
        }
      } catch (e) {
        if (!active) return;
        setLoadError(
          e instanceof Error ? e.message : "수업 기록을 불러오지 못했어요",
        );
      } finally {
        if (active) setLoading(false);
      }
    }

    load();
    return () => {
      active = false;
    };
  }, [classId, lessonDate]);

  function handleAddPoint() {
    if (points.length >= 3) return;
    setPoints((prev) => [...prev, ""]);
  }

  function handleRemovePoint(index: number) {
    if (points.length <= 1) return;
    setPoints((prev) => prev.filter((_, idx) => idx !== index));
  }

  function handleChangePoint(index: number, value: string) {
    setPoints((prev) => prev.map((p, idx) => (idx === index ? value : p)));
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSaveError(null);
    setSaveSuccess(null);

    const trimmedTopic = topic.trim();
    const trimmedContent = content.trim();
    const trimmedHomework = homework.trim();
    const trimmedPoints = points.map((p) => p.trim());

    if (charLength(trimmedTopic) < 1 || charLength(trimmedTopic) > TOPIC_MAX) {
      setSaveError(`수업 주제는 1~${TOPIC_MAX}자로 써 주세요`);
      return;
    }
    if (trimmedContent && charLength(trimmedContent) > CONTENT_MAX) {
      setSaveError(`수업 내용은 ${CONTENT_MAX}자까지 쓸 수 있어요`);
      return;
    }
    if (!noHomework && !trimmedHomework) {
      setSaveError("숙제 범위를 쓰거나 '숙제 없음'을 골라 주세요");
      return;
    }
    if (trimmedPoints.length < 1 || trimmedPoints.length > 3) {
      setSaveError("강조 포인트는 1~3개 넣어 주세요");
      return;
    }
    if (trimmedPoints.some((p) => charLength(p) < 1 || charLength(p) > POINT_MAX)) {
      setSaveError(`강조 포인트는 태그마다 1~${POINT_MAX}자로 써 주세요`);
      return;
    }

    setSaving(true);
    try {
      const result = await saveLessonRecord(classId, lessonDate, {
        topic: trimmedTopic,
        content: trimmedContent || null,
        homework: noHomework ? null : trimmedHomework,
        points: trimmedPoints,
      });

      setSavedLesson(result);
      setTopic(result.topic);
      setContent(result.content ?? "");
      setNoHomework(result.homework === null);
      setHomework(result.homework ?? "");
      setPoints(result.points);

      setSaveSuccess(
        result.homework_due
          ? `수업 기록을 저장했어요. 숙제 마감일은 다음 수업 날(${formatKstDay(result.homework_due)})로 자동 설정되었어요.`
          : "수업 기록을 저장했어요. ('숙제 없음' 수업)",
      );
    } catch (e) {
      setSaveError(
        e instanceof Error ? e.message : "수업 기록을 저장하지 못했어요",
      );
    } finally {
      setSaving(false);
    }
  }

  const isEditMode = savedLesson !== null;

  return (
    <main className="mx-auto w-full max-w-2xl space-y-6 px-6 py-8">
      <div>
        <Link
          href="/teacher"
          className="text-xs font-medium text-gray-600 hover:text-gray-800"
        >
          ← 선생님 홈 (2주 달력)
        </Link>
        <h1 className="mt-1 text-2xl font-extrabold text-gray-900">
          {isEditMode ? "수업 기록 보기·수정" : "수업 기록 입력"}
        </h1>
        {isEditMode && (
          <p className="mt-1 text-xs text-gray-600">
            수정해도 학생이 이미 만든 계획·복습·회고는 바뀌지 않고, 이후 AI
            호출부터 수정된 기록을 써요.
          </p>
        )}
      </div>

      {loading ? (
        <div className="rounded-3xl bg-white p-6 text-center text-sm text-gray-600">
          수업 정보를 불러오는 중이에요…
        </div>
      ) : loadError ? (
        <p
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          {loadError}
        </p>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-6">
          {/* T1-01 수업 정보 */}
          <section className="rounded-2xl bg-gray-50 p-4">
            <h2 className="text-xs font-semibold text-gray-600">수업 정보</h2>
            <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-gray-900">
              <span className="font-bold">{meta?.className}</span>
              <span>{formatKstDay(lessonDate)}</span>
              <span>{meta?.timeRange}</span>
            </div>
          </section>

          {/* T1-02 수업 주제 및 내용 */}
          <section className="space-y-4 rounded-3xl bg-white p-5">
            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label
                  htmlFor="lesson-topic"
                  className="text-sm font-semibold text-gray-800"
                >
                  수업 주제 (필수, 학생에게 보임)
                </label>
                <span className="text-xs text-gray-600">
                  {charLength(topic)}/{TOPIC_MAX}자
                </span>
              </div>
              <input
                id="lesson-topic"
                type="text"
                required
                maxLength={TOPIC_MAX}
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                placeholder="예: 이차방정식 판별식"
                className="w-full rounded-xl border border-transparent bg-gray-100 px-3 py-2.5 text-sm text-gray-900 outline-none focus:border-blue-500 focus:bg-white"
              />
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label
                  htmlFor="lesson-content"
                  className="text-sm font-semibold text-gray-800"
                >
                  수업 내용 (선택, AI 참고용)
                </label>
                <span className="text-xs text-gray-600">
                  {charLength(content)}/{CONTENT_MAX}자
                </span>
              </div>
              <textarea
                id="lesson-content"
                rows={4}
                maxLength={CONTENT_MAX}
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder="핵심 개념, 다룬 예제 등 2~3줄로 적어 주세요 (비워도 저장 가능)"
                className="w-full rounded-xl border border-transparent bg-gray-100 px-3 py-2.5 text-sm text-gray-900 outline-none focus:border-blue-500 focus:bg-white"
              />
            </div>
          </section>

          {/* T1-03 숙제 범위·자동 마감 */}
          <section className="space-y-3 rounded-3xl bg-white p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label
                htmlFor="lesson-homework"
                className="text-sm font-semibold text-gray-800"
              >
                숙제 범위 (필수: 범위 입력 또는 &apos;숙제 없음&apos;)
              </label>
              <label className="flex cursor-pointer items-center gap-2 text-sm font-medium text-gray-700">
                <input
                  type="checkbox"
                  checked={noHomework}
                  onChange={(e) => setNoHomework(e.target.checked)}
                  className="h-4 w-4 accent-blue-500"
                />
                숙제 없음
              </label>
            </div>

            <input
              id="lesson-homework"
              type="text"
              disabled={noHomework}
              required={!noHomework}
              value={noHomework ? "" : homework}
              onChange={(e) => setHomework(e.target.value)}
              placeholder={
                noHomework
                  ? "숙제 없음이 선택되었어요 (학생은 계획 세우기를 건너뜀)"
                  : "교재명·쪽수 입력 (예: 쎈 p.42~45)"
              }
              className="w-full rounded-xl border border-transparent bg-gray-100 px-3 py-2.5 text-sm text-gray-900 outline-none focus:border-blue-500 focus:bg-white disabled:bg-gray-100 disabled:text-gray-600"
            />

            {!noHomework && (
              <p className="text-xs text-gray-600">
                {savedLesson?.homework_due
                  ? `숙제 마감일: ${formatKstDay(savedLesson.homework_due)} (다음 수업 날 자동 지정)`
                  : "숙제 마감일은 별도로 입력하지 않으며, 저장 시 다음 수업 날로 자동 정해져요."}
              </p>
            )}
          </section>

          {/* T1-04 강조 포인트 태그 (1~3개, 각 최대 20자) */}
          <section className="space-y-3 rounded-3xl bg-white p-5">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-gray-800">
                  강조 포인트 태그 (1~3개 필수, 각 최대 {POINT_MAX}자)
                </h2>
                <p className="mt-0.5 text-xs text-gray-600">
                  학생의 회고 화면에서 헷갈린 곳 선택지로 보여져요.
                </p>
              </div>
              <button
                type="button"
                disabled={points.length >= 3}
                onClick={handleAddPoint}
                className="shrink-0 rounded-xl bg-gray-100 px-2.5 py-1 text-xs font-medium text-gray-700 transition hover:bg-gray-200 disabled:cursor-not-allowed disabled:opacity-50"
              >
                + 태그 추가
              </button>
            </div>

            <div className="space-y-2">
              {points.map((tag, idx) => (
                <div key={idx} className="flex items-center gap-2">
                  <input
                    aria-label={`강조 포인트 ${idx + 1}`}
                    type="text"
                    required
                    maxLength={POINT_MAX}
                    value={tag}
                    onChange={(e) => handleChangePoint(idx, e.target.value)}
                    placeholder="예: 판별식 부호 실수 주의"
                    className="flex-1 rounded-xl border border-transparent bg-gray-100 px-3 py-2.5 text-sm text-gray-900 outline-none focus:border-blue-500 focus:bg-white"
                  />
                  <span className="w-12 text-right text-xs text-gray-600">
                    {charLength(tag)}/{POINT_MAX}
                  </span>
                  {points.length > 1 && (
                    <button
                      type="button"
                      onClick={() => handleRemovePoint(idx)}
                      className="rounded-xl bg-gray-100 px-2.5 py-2 text-xs text-gray-600 transition hover:bg-gray-200"
                    >
                      삭제
                    </button>
                  )}
                </div>
              ))}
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

          {saveSuccess && (
            <p className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">
              {saveSuccess}
            </p>
          )}

          <div className="flex justify-end gap-2">
            <Link
              href="/teacher"
              className="rounded-xl bg-gray-100 px-4 py-2.5 text-sm font-medium text-gray-700 transition hover:bg-gray-200"
            >
              달력으로 돌아가기
            </Link>
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-blue-500 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-600 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {saving ? "저장 중…" : isEditMode ? "수정 저장" : "저장하기"}
            </button>
          </div>
        </form>
      )}
    </main>
  );
}
