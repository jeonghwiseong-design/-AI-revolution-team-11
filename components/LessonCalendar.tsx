"use client";

// T0(2주)·S0(1주) 공용 수업 달력 (기능 명세서 T0-01, S0-01, 통일 명세서 4장·10장). 담당: 희찬
// 월요일 시작, 앞뒤 주/2주 이동, 한국 시간 계산은 lib/utils/time.ts만 사용합니다.

import { useState, type ReactNode } from "react";
import type { TeacherCalendarItem } from "@/lib/db/teacher";
import type { StudentCalendarItem, StudentLessonStatus } from "@/lib/db/student";
import {
  addDays,
  formatKstDay,
  formatKstTime,
  toKstDate,
  todayKst,
  weekStartOf,
} from "@/lib/utils/time";
import type { DateString } from "@/types/database";

const WEEKDAY_LABELS = ["월", "화", "수", "목", "금", "토", "일"] as const;

// 학생 진행 상태 라벨 및 스타일 (기능 명세서 4장·통일 명세서 10장 표)
const STUDENT_STATUS_META: Record<
  StudentLessonStatus,
  { label: string; badgeClass: string }
> = {
  locked: { label: "잠금", badgeClass: "bg-gray-100 text-gray-600" },
  plan: { label: "계획 전", badgeClass: "bg-amber-100 text-amber-800" },
  review: { label: "복습 중", badgeClass: "bg-blue-100 text-blue-800" },
  reflect: { label: "회고 남음", badgeClass: "bg-violet-100 text-violet-800" },
  done: { label: "완료", badgeClass: "bg-emerald-100 text-emerald-800" },
  closed: { label: "마감", badgeClass: "bg-gray-200 text-gray-700" },
};

interface BaseProps {
  /** 표시 주 수 (T0 기본 2주, S0 기본 1주) */
  weeks?: 1 | 2;
  /** 시작 날짜가 속한 주의 월요일 ('YYYY-MM-DD'). 생략하면 이번 주 월요일 */
  startDate?: DateString;
  onStartDateChange?: (nextStartDate: DateString) => void;
  loading?: boolean;
}

export type LessonCalendarProps =
  | (BaseProps & {
      mode: "teacher";
      items: TeacherCalendarItem[];
      onSelectLesson?: (item: TeacherCalendarItem) => void;
      renderLesson?: (item: TeacherCalendarItem) => ReactNode;
    })
  | (BaseProps & {
      mode: "student";
      items: StudentCalendarItem[];
      onSelectLesson?: (item: StudentCalendarItem) => void;
      renderLesson?: (item: StudentCalendarItem) => ReactNode;
    });

function getTeacherStatusText(item: TeacherCalendarItem): {
  label: string;
  badgeClass: string;
} {
  if (!item.ended) {
    return { label: "수업 전", badgeClass: "bg-gray-100 text-gray-600" };
  }
  if (!item.lesson_id) {
    return { label: "기록 전", badgeClass: "bg-amber-100 text-amber-800" };
  }
  if (item.has_insight) {
    return { label: "기록·현황", badgeClass: "bg-emerald-100 text-emerald-800" };
  }
  return { label: "기록 완료", badgeClass: "bg-blue-100 text-blue-800" };
}

function DefaultTeacherCard({
  item,
  onSelect,
}: {
  item: TeacherCalendarItem;
  onSelect?: (item: TeacherCalendarItem) => void;
}) {
  const status = getTeacherStatusText(item);
  const timeText = `${formatKstTime(item.starts_at)}~${formatKstTime(item.ends_at)}`;

  const inner = (
    <div className="flex flex-col gap-1 text-left">
      <div className="flex flex-wrap items-center justify-between gap-x-1 gap-y-1">
        <span className="min-w-0 truncate text-sm font-semibold text-gray-900">
          {item.class_name}
        </span>
        <span
          className={`shrink-0 whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-semibold ${status.badgeClass}`}
        >
          {status.label}
        </span>
      </div>
      <span className="whitespace-nowrap text-xs text-gray-600">{timeText}</span>
    </div>
  );

  if (onSelect) {
    return (
      <button
        type="button"
        onClick={() => onSelect(item)}
        className="w-full min-w-0 overflow-hidden rounded-xl bg-gray-50 p-2.5 text-left transition hover:bg-blue-50 lg:p-2"
      >
        {inner}
      </button>
    );
  }

  return (
    <div className="min-w-0 overflow-hidden rounded-xl bg-gray-50 p-2.5 lg:p-2">
      {inner}
    </div>
  );
}

function DefaultStudentCard({
  item,
  onSelect,
}: {
  item: StudentCalendarItem;
  onSelect?: (item: StudentCalendarItem) => void;
}) {
  const meta = STUDENT_STATUS_META[item.status];
  const timeText = `${formatKstTime(item.starts_at)}~${formatKstTime(item.ends_at)}`;
  // 기록 전이면 반 이름을 표시 (S0-01)
  const title = item.topic ?? item.class_name;
  // 잠금 상태이거나 기록 없이 마감된 수업은 열리지 않음 (통일 명세서 10장)
  const canOpen =
    item.status !== "locked" &&
    !(item.status === "closed" && item.lesson_id === null);
  const showNotRecordedNotice =
    item.status === "locked" && item.ended && item.lesson_id === null;
  const deadlineDate = toKstDate(new Date(item.reflect_deadline));
  const deadlineText = `${formatKstDay(deadlineDate)} ${formatKstTime(item.reflect_deadline)}`;

  const inner = (
    <div className="flex flex-col gap-1 text-left">
      <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
        <span className="min-w-0 truncate text-sm font-semibold text-gray-900">
          {title}
        </span>
        <span
          className={`shrink-0 whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-semibold ${meta.badgeClass}`}
        >
          {meta.label}
        </span>
      </div>
      <span className="whitespace-nowrap text-xs text-gray-600">{timeText}</span>
      {item.status === "reflect" && (
        <span className="break-keep text-xs font-medium leading-snug text-violet-700">
          회고 마감 {deadlineText}
        </span>
      )}
      {showNotRecordedNotice && (
        <span className="break-keep text-xs leading-snug text-gray-600">
          선생님이 아직 수업 기록을 쓰지 않았어요
        </span>
      )}
    </div>
  );

  if (canOpen && onSelect) {
    return (
      <button
        type="button"
        onClick={() => onSelect(item)}
        className="w-full min-w-0 overflow-hidden rounded-xl bg-gray-50 p-3 text-left transition hover:bg-blue-50"
      >
        {inner}
      </button>
    );
  }

  return (
    <div className="min-w-0 overflow-hidden rounded-xl bg-gray-50 p-3">
      {inner}
    </div>
  );
}

export default function LessonCalendar(props: LessonCalendarProps) {
  const weeks = props.weeks ?? (props.mode === "teacher" ? 2 : 1);
  const today = todayKst();
  const defaultMonday = weekStartOf(today);
  const [internalStart, setInternalStart] = useState<DateString>(defaultMonday);

  // 외부에서 startDate를 넘기면 제어 모드로, 아니면 내부 상태로 관리
  const currentStart = props.startDate
    ? weekStartOf(props.startDate)
    : internalStart;
  const totalDays = weeks * 7;
  const endDate = addDays(currentStart, totalDays - 1);

  function movePeriod(deltaDays: number) {
    const next = addDays(currentStart, deltaDays);
    if (!props.startDate) setInternalStart(next);
    props.onStartDateChange?.(next);
  }

  function moveToThisWeek() {
    if (!props.startDate) setInternalStart(defaultMonday);
    props.onStartDateChange?.(defaultMonday);
  }

  // 날짜별 수업 묶기 (같은 날 여러 반 수업이 있을 수 있음)
  const dayList = Array.from({ length: totalDays }, (_, idx) =>
    addDays(currentStart, idx),
  );
  const weekRows = Array.from({ length: weeks }, (_, w) =>
    dayList.slice(w * 7, (w + 1) * 7),
  );

  const stepLabel = weeks === 2 ? "2주" : "주";

  return (
    <section
      aria-label={props.mode === "teacher" ? "선생님 2주 달력" : "학생 1주 달력"}
      className="w-full space-y-3"
    >
      {/* 상단 기간 표시 및 앞뒤 이동 */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-white px-4 py-3">
        <p className="text-base font-bold text-gray-900">
          {formatKstDay(currentStart)} ~ {formatKstDay(endDate)}
        </p>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => movePeriod(-totalDays)}
            className="rounded-xl bg-gray-100 px-2.5 py-1 text-xs font-medium text-gray-700 transition hover:bg-gray-200"
          >
            이전 {stepLabel}
          </button>
          <button
            type="button"
            onClick={moveToThisWeek}
            className="rounded-xl bg-gray-100 px-2.5 py-1 text-xs font-medium text-gray-700 transition hover:bg-gray-200"
          >
            이번 주
          </button>
          <button
            type="button"
            onClick={() => movePeriod(totalDays)}
            className="rounded-xl bg-gray-100 px-2.5 py-1 text-xs font-medium text-gray-700 transition hover:bg-gray-200"
          >
            다음 {stepLabel}
          </button>
        </div>
      </div>

      {/* 선생님 PC(7열) 요일 머리글. 학생 화면은 휴대폰 크기 기준이라 폭과 상관없이
          날짜를 세로 목록으로 보여 주고, 요일은 각 날짜 칸 안에 함께 표시 */}
      <div
        className={
          props.mode === "teacher" ? "hidden grid-cols-7 gap-2 lg:grid" : "hidden"
        }
      >
        {WEEKDAY_LABELS.map((label) => (
          <div
            key={label}
            className="py-1 text-center text-xs font-semibold text-gray-600"
          >
            {label}
          </div>
        ))}
      </div>

      {props.loading && (
        <p className="py-2 text-center text-xs text-gray-600">
          달력을 불러오는 중이에요…
        </p>
      )}

      {/* 주 단위 행 (월요일~일요일) */}
      <div className="space-y-2">
        {weekRows.map((row, weekIdx) => (
          <div
            key={row[0] ?? weekIdx}
            className={
              props.mode === "teacher"
                ? "grid grid-cols-1 gap-2 lg:grid-cols-7"
                : "grid grid-cols-1 gap-2"
            }
          >
            {row.map((day) => {
              const isToday = day === today;
              const dayItems = props.items.filter(
                (item) => item.lesson_date === day,
              );

              return (
                <div
                  key={day}
                  className={`flex min-w-0 flex-col gap-2 rounded-2xl p-3 ${
                    // 세로 목록(1열)에서는 수업 없는 날을 낮게 접어 한눈에 보이게 함.
                    // 선생님 7열에서는 칸이 좁으므로 안쪽 여백을 줄임
                    dayItems.length > 0
                      ? "min-h-24"
                      : props.mode === "teacher"
                        ? "lg:min-h-24"
                        : ""
                  } ${props.mode === "teacher" ? "lg:p-2.5" : ""} ${
                    isToday ? "bg-white ring-2 ring-blue-500" : "bg-white"
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-1">
                    <span
                      className={`whitespace-nowrap text-xs font-semibold ${
                        isToday ? "text-blue-600" : "text-gray-700"
                      }`}
                    >
                      {formatKstDay(day)}
                    </span>
                    {isToday && (
                      <span className="whitespace-nowrap rounded-full bg-blue-500 px-2 py-0.5 text-[10px] font-semibold text-white">
                        오늘
                      </span>
                    )}
                  </div>

                  {dayItems.length > 0 && (
                    <div className="flex min-w-0 flex-col gap-1.5">
                      {props.mode === "teacher"
                        ? (dayItems as TeacherCalendarItem[]).map((item) => (
                            <div key={`${item.class_id}-${item.lesson_date}`} className="min-w-0">
                              {props.renderLesson ? (
                                props.renderLesson(item)
                              ) : (
                                <DefaultTeacherCard
                                  item={item}
                                  onSelect={props.onSelectLesson}
                                />
                              )}
                            </div>
                          ))
                        : (dayItems as StudentCalendarItem[]).map((item) => (
                            <div key={`${item.class_id}-${item.lesson_date}`} className="min-w-0">
                              {props.renderLesson ? (
                                props.renderLesson(item)
                              ) : (
                                <DefaultStudentCard
                                  item={item}
                                  onSelect={props.onSelectLesson}
                                />
                              )}
                            </div>
                          ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        ))}
      </div>
    </section>
  );
}
