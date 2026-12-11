"use client";

// S0 학생 홈 (1주 달력). 담당: 희찬 (기능 명세서 S0-01·02·4장, 통일 명세서 4장·8장·10장)
// 데이터는 @/lib/db(getStudentCalendar)만, 날짜 계산은 @/lib/utils/time만 사용합니다.

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import LessonCalendar from "@/components/LessonCalendar";
import { getStudentCalendar, type StudentCalendarItem } from "@/lib/db";
import { addDays, todayKst, weekStartOf } from "@/lib/utils/time";
import type { DateString } from "@/types/database";

export default function StudentHomePage() {
  const router = useRouter();
  const [startDate, setStartDate] = useState<DateString>(() =>
    weekStartOf(todayKst()),
  );
  const [items, setItems] = useState<StudentCalendarItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const toDate = addDays(startDate, 6);

    async function load() {
      try {
        const data = await getStudentCalendar(startDate, toDate);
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

  function handleStartDateChange(nextStart: DateString) {
    if (nextStart === startDate) return;
    setLoading(true);
    setErrorMessage(null);
    setStartDate(nextStart);
  }

  // S0-02 상태별 화면 이동 (통일 명세서 10장 표)
  function handleSelectLesson(item: StudentCalendarItem) {
    if (!item.lesson_id || item.status === "locked") return;

    switch (item.status) {
      case "plan":
        router.push(`/student/lessons/${item.lesson_id}/plan`);
        break;
      case "review":
        router.push(`/student/lessons/${item.lesson_id}/review`);
        break;
      case "reflect":
        router.push(`/student/lessons/${item.lesson_id}/reflect`);
        break;
      case "done":
      case "closed":
        router.push(`/student/lessons/${item.lesson_id}/history`);
        break;
    }
  }

  return (
    <main className="mx-auto w-full max-w-2xl space-y-5 px-4 py-6">
      <div>
        <h1 className="text-2xl font-extrabold text-gray-900">내 수업 달력</h1>
        <p className="mt-1 text-sm text-gray-600">
          수업을 누르면 계획·복습·회고 또는 기록 보기로 이동해요.
        </p>
      </div>

      {errorMessage && (
        <p
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          {errorMessage}
        </p>
      )}

      {/* S0-01 1주 달력 (월요일 시작, 앞뒤 주 이동) */}
      <LessonCalendar
        mode="student"
        weeks={1}
        startDate={startDate}
        onStartDateChange={handleStartDateChange}
        items={items}
        loading={loading}
        onSelectLesson={handleSelectLesson}
      />
    </main>
  );
}
