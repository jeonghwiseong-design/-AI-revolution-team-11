"use client";

// T3 반 관리. 담당: 희찬 (기능 명세서 COM-03, T3-01~03, 9장, 통일 명세서 4장·8장)
// 데이터는 @/lib/db(getMyClasses, getClassStudents)와 POST /api/classes만 사용합니다.
// 과목(수학)·학년(고2)은 고정이라 입력 칸을 두지 않으며, 만든 반의 수정·삭제 및 학생 내보내기 버튼은 만들지 않습니다(9장).

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { getClassStudents, getMyClasses } from "@/lib/db";
import type { ApiResponse } from "@/lib/api/response";
import type { Class, ClassSchedule, Profile } from "@/types/database";

type ClassWithSchedules = Class & { schedules: ClassSchedule[] };
type StudentItem = Pick<Profile, "id" | "name">;

interface ScheduleDraft {
  id: string;
  weekday: number;
  start_time: string;
  end_time: string;
}

// 한 주는 월요일부터 (명세서 10장)
const WEEKDAY_OPTIONS: { value: number; label: string }[] = [
  { value: 1, label: "월" },
  { value: 2, label: "화" },
  { value: 3, label: "수" },
  { value: 4, label: "목" },
  { value: 5, label: "금" },
  { value: 6, label: "토" },
  { value: 0, label: "일" },
];

const WEEKDAY_NAME: Record<number, string> = {
  0: "일",
  1: "월",
  2: "화",
  3: "수",
  4: "목",
  5: "금",
  6: "토",
};

function createScheduleDraft(weekday = 1): ScheduleDraft {
  return {
    id: crypto.randomUUID(),
    weekday,
    start_time: "19:00",
    end_time: "21:00",
  };
}

function formatScheduleList(schedules: ClassSchedule[]): string {
  if (schedules.length === 0) return "시간표 없음";
  return schedules
    .map(
      (s) =>
        `${WEEKDAY_NAME[s.weekday] ?? s.weekday} ${s.start_time.slice(0, 5)}~${s.end_time.slice(0, 5)}`,
    )
    .join(" · ");
}

export default function TeacherClassesPage() {
  const [classes, setClasses] = useState<ClassWithSchedules[]>([]);
  const [loadingClasses, setLoadingClasses] = useState(true);
  const [listError, setListError] = useState<string | null>(null);

  // T3-01 반 만들기 폼 상태
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [className, setClassName] = useState("");
  const [schedules, setSchedules] = useState<ScheduleDraft[]>(() => [
    createScheduleDraft(2),
    createScheduleDraft(4),
  ]);
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);
  const [createdNotice, setCreatedNotice] = useState<string | null>(null);

  // T3-02 복사 피드백
  const [copiedClassId, setCopiedClassId] = useState<string | null>(null);
  const [copyError, setCopyError] = useState<string | null>(null);

  // T3-03 선택된 반의 학생 목록
  const [selectedClassId, setSelectedClassId] = useState<string | null>(null);
  const [students, setStudents] = useState<StudentItem[]>([]);
  const [loadingStudents, setLoadingStudents] = useState(false);
  const [studentsError, setStudentsError] = useState<string | null>(null);
  const activeClassRequestRef = useRef<string | null>(null);

  const refreshClasses = useCallback(async () => {
    setLoadingClasses(true);
    setListError(null);
    try {
      const list = await getMyClasses();
      setClasses(list);
      return list;
    } catch (e) {
      setListError(
        e instanceof Error ? e.message : "반 목록을 불러오지 못했어요",
      );
      return null;
    } finally {
      setLoadingClasses(false);
    }
  }, []);

  useEffect(() => {
    let active = true;

    async function load() {
      try {
        const list = await getMyClasses();
        if (!active) return;
        setClasses(list);
      } catch (e) {
        if (!active) return;
        setListError(
          e instanceof Error ? e.message : "반 목록을 불러오지 못했어요",
        );
      } finally {
        if (active) setLoadingClasses(false);
      }
    }

    load();
    return () => {
      active = false;
    };
  }, []);

  async function handleSelectClass(classId: string) {
    // 빠르게 다른 반을 연속 클릭했을 때 이전 요청 응답이 최신 목록을 덮어쓰지 않도록 현재 요청 classId를 추적
    activeClassRequestRef.current = classId;
    setSelectedClassId(classId);
    setLoadingStudents(true);
    setStudentsError(null);
    try {
      const rows = await getClassStudents(classId);
      if (activeClassRequestRef.current !== classId) return;
      setStudents(rows);
    } catch (e) {
      if (activeClassRequestRef.current !== classId) return;
      setStudents([]);
      setStudentsError(
        e instanceof Error ? e.message : "반 학생 목록을 불러오지 못했어요",
      );
    } finally {
      if (activeClassRequestRef.current === classId) {
        setLoadingStudents(false);
      }
    }
  }

  function handleAddScheduleRow() {
    if (schedules.length >= 7) return;
    const used = new Set(schedules.map((s) => s.weekday));
    const nextDay =
      WEEKDAY_OPTIONS.find((opt) => !used.has(opt.value))?.value ?? 1;
    setSchedules((prev) => [...prev, createScheduleDraft(nextDay)]);
  }

  function handleRemoveScheduleRow(id: string) {
    if (schedules.length <= 1) return;
    setSchedules((prev) => prev.filter((s) => s.id !== id));
  }

  function handleChangeSchedule(
    id: string,
    field: "weekday" | "start_time" | "end_time",
    value: number | string,
  ) {
    setSchedules((prev) =>
      prev.map((row) => (row.id === id ? { ...row, [field]: value } : row)),
    );
  }

  async function handleCreateSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setCreateError(null);
    setCreatedNotice(null);

    const trimmedName = className.trim();
    if (!trimmedName) {
      setCreateError("반 이름을 입력해 주세요");
      return;
    }
    if ([...trimmedName].length > 20) {
      setCreateError("반 이름은 20자 이하로 입력해 주세요");
      return;
    }
    if (schedules.length === 0) {
      setCreateError("수업 요일과 시간을 하나 이상 입력해 주세요");
      return;
    }

    // 하루 1번 제한 및 시간 유효성 사전 확인 (서버 API와 동일 규칙)
    const seenWeekdays = new Set<number>();
    for (const s of schedules) {
      if (seenWeekdays.has(s.weekday)) {
        setCreateError(
          `${WEEKDAY_NAME[s.weekday]}요일이 두 번 들어갔어요. 한 반은 하루에 수업 1번이에요`,
        );
        return;
      }
      seenWeekdays.add(s.weekday);
      if (!s.start_time || !s.end_time || s.end_time <= s.start_time) {
        setCreateError(
          `${WEEKDAY_NAME[s.weekday]}요일 수업의 끝나는 시각이 시작 시각보다 늦어야 해요`,
        );
        return;
      }
    }

    setCreating(true);
    try {
      const res = await fetch("/api/classes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: trimmedName,
          schedules: schedules.map(({ weekday, start_time, end_time }) => ({
            weekday,
            start_time,
            end_time,
          })),
        }),
      });
      const body = (await res.json()) as ApiResponse<{
        class_id: string;
        invite_code: string;
      }>;

      if (!res.ok || !body.ok) {
        setCreateError(
          body.ok ? "반을 만들지 못했어요" : body.error.message,
        );
        return;
      }

      setCreatedNotice(
        `'${trimmedName}' 반이 만들어졌어요. 초대 코드: ${body.data.invite_code}`,
      );
      setClassName("");
      setSchedules([createScheduleDraft(2), createScheduleDraft(4)]);
      setShowCreateForm(false);

      await refreshClasses();
      await handleSelectClass(body.data.class_id);
    } catch {
      setCreateError("반을 만들지 못했어요. 잠시 후 다시 시도해 주세요");
    } finally {
      setCreating(false);
    }
  }

  async function handleCopyInviteCode(classId: string, inviteCode: string) {
    setCopyError(null);
    try {
      await navigator.clipboard.writeText(inviteCode);
      setCopiedClassId(classId);
      setTimeout(() => {
        setCopiedClassId((prev) => (prev === classId ? null : prev));
      }, 2000);
    } catch {
      setCopyError("초대 코드를 복사하지 못했어요. 직접 선택해 복사해 주세요");
    }
  }

  const selectedClass =
    classes.find((c) => c.id === selectedClassId) ?? null;

  return (
    <main className="mx-auto w-full max-w-4xl space-y-6 px-6 py-8">
      {/* 상단 제목 + T3-01 '반 만들기' 버튼 */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link
            href="/teacher"
            className="text-xs font-medium text-gray-600 hover:text-gray-800"
          >
            ← 선생님 홈 (2주 달력)
          </Link>
          <h1 className="mt-1 text-2xl font-extrabold text-gray-900">반 관리</h1>
          <p className="mt-0.5 text-sm text-gray-600">
            과목(수학)·학년(고2)은 고정이에요. 반을 만든 뒤 초대 코드를 학생에게
            전달해 주세요.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setCreateError(null);
            setShowCreateForm((prev) => !prev);
          }}
          className={`rounded-xl px-4 py-2 text-sm font-semibold transition ${
            // 폼이 열려 있으면 '닫기'는 보조 버튼 모양(주요 버튼은 폼 안의 '반 만들기 완료')
            showCreateForm
              ? "bg-white text-gray-800 hover:bg-gray-50"
              : "bg-blue-500 text-white hover:bg-blue-600"
          }`}
        >
          {showCreateForm ? "닫기" : "반 만들기"}
        </button>
      </div>

      {createdNotice && (
        <p className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">
          {createdNotice}
        </p>
      )}

      {/* T3-01 반 만들기 폼 */}
      {showCreateForm && (
        <section
          aria-label="새 반 만들기"
          className="rounded-3xl bg-white p-6"
        >
          <h2 className="text-base font-bold text-gray-900">새 반 만들기</h2>
          <p className="mt-1 text-xs text-gray-600">
            한 반은 하루에 수업 1번만 등록할 수 있으며, 만든 반의 정보·시간표는
            수정하거나 삭제할 수 없어요.
          </p>

          <form onSubmit={handleCreateSubmit} className="mt-4 space-y-4">
            <div>
              <label
                htmlFor="class-name"
                className="mb-1.5 block text-sm font-medium text-gray-700"
              >
                반 이름 (최대 20자)
              </label>
              <input
                id="class-name"
                type="text"
                required
                maxLength={20}
                value={className}
                onChange={(e) => setClassName(e.target.value)}
                placeholder="예: 고2 수학A"
                className="w-full rounded-xl border border-transparent bg-gray-100 px-3 py-2.5 text-sm text-gray-900 outline-none focus:border-blue-500 focus:bg-white"
              />
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-gray-700">
                  수업 요일·시간
                </span>
                <button
                  type="button"
                  disabled={schedules.length >= 7}
                  onClick={handleAddScheduleRow}
                  className="rounded-xl bg-gray-100 px-2.5 py-1 text-xs font-medium text-gray-700 transition hover:bg-gray-200 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  + 요일 추가
                </button>
              </div>

              <div className="space-y-2">
                {schedules.map((row, idx) => (
                  <div
                    key={row.id}
                    className="flex flex-wrap items-center gap-2 rounded-2xl bg-gray-50 p-2.5"
                  >
                    <select
                      aria-label={`수업 ${idx + 1} 요일`}
                      value={row.weekday}
                      onChange={(e) =>
                        handleChangeSchedule(
                          row.id,
                          "weekday",
                          Number(e.target.value),
                        )
                      }
                      className="rounded-xl bg-gray-100 px-2.5 py-1.5 text-sm text-gray-900"
                    >
                      {WEEKDAY_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}요일
                        </option>
                      ))}
                    </select>

                    <input
                      aria-label={`수업 ${idx + 1} 시작 시각`}
                      type="time"
                      required
                      value={row.start_time}
                      onChange={(e) =>
                        handleChangeSchedule(
                          row.id,
                          "start_time",
                          e.target.value,
                        )
                      }
                      className="rounded-xl bg-gray-100 px-2.5 py-1.5 text-sm text-gray-900"
                    />
                    <span className="text-sm text-gray-600">~</span>
                    <input
                      aria-label={`수업 ${idx + 1} 끝나는 시각`}
                      type="time"
                      required
                      value={row.end_time}
                      onChange={(e) =>
                        handleChangeSchedule(row.id, "end_time", e.target.value)
                      }
                      className="rounded-xl bg-gray-100 px-2.5 py-1.5 text-sm text-gray-900"
                    />

                    {schedules.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleRemoveScheduleRow(row.id)}
                        className="ml-auto rounded-xl bg-gray-100 px-2.5 py-1 text-xs text-gray-600 transition hover:bg-gray-200"
                      >
                        빼기
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {createError && (
              <p
                role="alert"
                className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
              >
                {createError}
              </p>
            )}

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setCreateError(null);
                  setShowCreateForm(false);
                }}
                className="rounded-xl bg-gray-100 px-4 py-2 text-sm font-medium text-gray-700 transition hover:bg-gray-200"
              >
                취소
              </button>
              <button
                type="submit"
                disabled={creating}
                className="rounded-xl bg-blue-500 px-4 py-2 text-sm font-semibold text-white transition hover:bg-blue-600 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {creating ? "만드는 중…" : "반 만들기 완료"}
              </button>
            </div>
          </form>
        </section>
      )}

      {listError && (
        <p
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          {listError}
        </p>
      )}

      {/* T3-02 반 목록 + T3-03 반 학생 목록 (PC 2열 배치) */}
      <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
        <section
          aria-label="내 반 목록"
          className="space-y-3 md:col-span-2"
        >
          <h2 className="text-base font-bold text-gray-900">내 반 목록</h2>

          {copyError && (
            <p
              role="alert"
              className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900"
            >
              {copyError}
            </p>
          )}

          {loadingClasses ? (
            <div className="rounded-3xl bg-white p-6 text-center text-sm text-gray-600">
              반 목록을 불러오는 중이에요…
            </div>
          ) : classes.length === 0 ? (
            <div className="rounded-3xl bg-white p-6 text-center">
              <p className="text-sm text-gray-600">아직 만든 반이 없어요</p>
            </div>
          ) : (
            <ul className="space-y-3">
              {classes.map((cls) => {
                const isSelected = cls.id === selectedClassId;
                const isCopied = copiedClassId === cls.id;
                return (
                  <li
                    key={cls.id}
                    className={`rounded-2xl border bg-white p-4 transition ${
                      isSelected
                        ? "border-blue-500 ring-1 ring-blue-500"
                        : "border-gray-200"
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <button
                        type="button"
                        onClick={() => handleSelectClass(cls.id)}
                        className="flex-1 text-left"
                      >
                        <p className="text-base font-bold text-gray-900">
                          {cls.name}
                        </p>
                        <p className="mt-1 text-sm text-gray-600">
                          {formatScheduleList(cls.schedules)}
                        </p>
                      </button>

                      <div className="flex items-center gap-2 rounded-2xl bg-gray-50 px-3 py-1.5">
                        <div className="text-right">
                          <span className="block text-[10px] font-medium text-gray-600">
                            초대 코드
                          </span>
                          <span className="font-mono text-sm font-bold tracking-wider text-gray-900">
                            {cls.invite_code}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            handleCopyInviteCode(cls.id, cls.invite_code)
                          }
                          className="rounded-xl bg-gray-100 px-2.5 py-1 text-xs font-medium text-gray-700 transition hover:bg-gray-200"
                        >
                          {isCopied ? "복사됨" : "복사"}
                        </button>
                      </div>
                    </div>

                    <div className="mt-3 flex justify-end">
                      <button
                        type="button"
                        onClick={() => handleSelectClass(cls.id)}
                        className="text-xs font-semibold text-gray-700 underline hover:text-gray-900"
                      >
                        {isSelected ? "학생 목록 보는 중" : "학생 목록 보기"}
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* T3-03 반 학생 목록 */}
        <section aria-label="반 학생 목록" className="space-y-3">
          <h2 className="text-base font-bold text-gray-900">반 학생 목록</h2>

          <div className="rounded-3xl bg-white p-4">
            {!selectedClass ? (
              <p className="py-6 text-center text-sm text-gray-600">
                왼쪽에서 반을 누르면 소속 학생 이름이 표시돼요.
              </p>
            ) : (
              <div className="space-y-3">
                <div className="flex items-center justify-between border-b border-gray-100 pb-2.5">
                  <h3 className="text-sm font-bold text-gray-900">
                    {selectedClass.name}
                  </h3>
                  <span className="text-xs font-medium text-gray-600">
                    {loadingStudents ? "불러오는 중" : `${students.length}명`}
                  </span>
                </div>

                {studentsError && (
                  <p
                    role="alert"
                    className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700"
                  >
                    {studentsError}
                  </p>
                )}

                {loadingStudents ? (
                  <p className="py-4 text-center text-sm text-gray-600">
                    학생 목록을 불러오는 중이에요…
                  </p>
                ) : students.length === 0 ? (
                  <p className="py-4 text-center text-sm text-gray-600">
                    아직 등록된 학생이 없어요
                  </p>
                ) : (
                  <ul className="divide-y divide-gray-100">
                    {students.map((student) => (
                      <li
                        key={student.id}
                        className="py-2 text-sm font-medium text-gray-800"
                      >
                        {student.name}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>
        </section>
      </div>
    </main>
  );
}
