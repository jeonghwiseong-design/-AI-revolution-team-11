"use client";

// T0 선생님 홈 (2주 달력). 담당: 희찬 (기능 명세서 T0-01~04, 통일 명세서 4장·8장·10장)
// 데이터는 @/lib/db(getTeacherCalendar)만 사용하고, 날짜 계산은 @/lib/utils/time만 사용합니다.

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import LessonCalendar from "@/components/LessonCalendar";
import { getTeacherCalendar, type TeacherCalendarItem } from "@/lib/db";
import {
  addDays,
  formatKstDay,
  formatKstTime,
  todayKst,
  weekStartOf,
} from "@/lib/utils/time";
import type { DateString } from "@/types/database";

function getRecordButtonLabel(item: TeacherCalendarItem): string {
  if (!item.ended) return "수업 기록하기";
  return item.lesson_id ? "기록 보기·수정" : "기록하기";
}

function getLessonMenuHint(item: TeacherCalendarItem): string | null {
  if (!item.ended) {
    return "수업이 끝난 뒤에 수업 기록을 작성할 수 있어요.";
  }
  if (!item.lesson_id) {
    return "수업 기록을 저장하고 회고 마감이 지나 반 현황이 만들어지면 반 학습 현황이 열려요.";
  }
  if (!item.has_insight) {
    return "반 현황 생성 시각이 지나면 반 학습 현황이 열려요. (회고 마감까지 기록이 없었으면 열리지 않아요.)";
  }
  return null;
}

export default function TeacherHomePage() {
  const router = useRouter();
  const [startDate, setStartDate] = useState<DateString>(() =>
    weekStartOf(todayKst()),
  );
  const [items, setItems] = useState<TeacherCalendarItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [selectedLesson, setSelectedLesson] =
    useState<TeacherCalendarItem | null>(null);

  useEffect(() => {
    let active = true;
    const toDate = addDays(startDate, 13);

    async function load() {
      try {
        const data = await getTeacherCalendar(startDate, toDate);
        if (!active) return;
        setItems(data);
        setErrorMessage(null);
      } catch (e) {
        if (!active) return;
        setErrorMessage(
          e instanceof Error ? e.message : "달력을 불러오지 못했어요",
        );
      } finally {
        if (active) setLoading(false);
      }
    }

    load();
    return () => {
      active = false;
    };
  }, [startDate]);

  useEffect(() => {
    if (!selectedLesson) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setSelectedLesson(null);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [selectedLesson]);

  function handleStartDateChange(nextStart: DateString) {
    if (nextStart === startDate) return;
    setLoading(true);
    setErrorMessage(null);
    setSelectedLesson(null);
    setStartDate(nextStart);
  }

  const canOpenRecord = selectedLesson ? selectedLesson.ended : false;
  const canOpenInsight = selectedLesson
    ? selectedLesson.has_insight && selectedLesson.lesson_id !== null
    : false;
  const menuHint = selectedLesson ? getLessonMenuHint(selectedLesson) : null;

  return (
    <main className="mx-auto w-full max-w-6xl space-y-6 px-6 py-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">수업 달력</h1>
          <p className="mt-1 text-sm text-gray-600">
            수업을 누르면 수업 기록하기와 반 학습 현황으로 이동할 수 있어요.
          </p>
        </div>
      </div>

      {errorMessage && (
        <p
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          {errorMessage}
        </p>
      )}

      {/* T0-01 2주 달력 (월요일 시작, 앞뒤 2주 이동) */}
      <LessonCalendar
        mode="teacher"
        weeks={2}
        startDate={startDate}
        onStartDateChange={handleStartDateChange}
        items={items}
        loading={loading}
        onSelectLesson={(item) => setSelectedLesson(item)}
      />

      {/* T0-04 화면 하단 '반 관리' 버튼 (→ T3) */}
      <div className="flex justify-end border-t border-gray-200 pt-4">
        <Link
          href="/teacher/classes"
          className="rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-semibold text-gray-800 transition hover:bg-gray-50"
        >
          반 관리
        </Link>
      </div>

      {/* T0-02 수업 메뉴 & T0-03 수업 상태별 버튼 */}
      {selectedLesson && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="수업 메뉴"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSelectedLesson(null);
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
        >
          <div className="w-full max-w-md space-y-4 rounded-2xl border border-gray-200 bg-white p-6 shadow-lg">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-gray-900">
                  {selectedLesson.class_name}
                </h2>
                <p className="mt-1 text-sm text-gray-600">
                  {formatKstDay(selectedLesson.lesson_date)}{" "}
                  {formatKstTime(selectedLesson.starts_at)}~
                  {formatKstTime(selectedLesson.ends_at)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedLesson(null)}
                className="rounded-lg border border-gray-300 px-3 py-1 text-xs font-medium text-gray-700 hover:bg-gray-50"
              >
                닫기
              </button>
            </div>

            {menuHint && (
              <p className="rounded-xl bg-gray-50 px-3.5 py-2.5 text-xs leading-relaxed text-gray-600">
                {menuHint}
              </p>
            )}

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <button
                type="button"
                disabled={!canOpenRecord}
                onClick={() => {
                  router.push(
                    `/teacher/record/${selectedLesson.class_id}/${selectedLesson.lesson_date}`,
                  );
                }}
                className="rounded-lg bg-gray-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-gray-800 disabled:cursor-not-allowed disabled:bg-gray-200 disabled:text-gray-500"
              >
                {getRecordButtonLabel(selectedLesson)}
              </button>

              <button
                type="button"
                disabled={!canOpenInsight}
                onClick={() => {
                  if (!selectedLesson.lesson_id) return;
                  router.push(
                    `/teacher/lessons/${selectedLesson.lesson_id}/insight`,
                  );
                }}
                className="rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-sm font-semibold text-gray-900 transition hover:bg-gray-50 disabled:cursor-not-allowed disabled:border-gray-200 disabled:bg-gray-100 disabled:text-gray-400"
              >
                반 학습 현황
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
