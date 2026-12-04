// POST /api/classes — 반·시간표 저장, 초대 코드 생성
// 기능 ID: T3-01, COM-03 / 담당: 휘성 (명세서 8장)
// 보내는 값: { name, schedules: [{ weekday, start_time, end_time }] } (과목·학년은 수학·고2 고정이라 보내지 않음)
// 돌려받는 값: { class_id, invite_code }
// 값 검사(어기면 INVALID_INPUT): 반 이름 1~20자, 시간표 1~7개, 요일 0~6, 같은 요일 중복 없음,
//   시각 "HH:MM", 끝 > 시작, 같은 선생님 다른 반과 같은 요일에 시간이 겹치지 않음 (끝과 시작이 맞닿는 것은 겹침 아님)
// 시간표 저장이 실패하면 방금 만든 반을 지우고 SERVER_ERROR (명세서 8장)

import type { Class, ClassSchedule } from "@/types/database";
import { requireRole } from "@/lib/api/auth";
import { fail, ok } from "@/lib/api/response";
import { createAdminClient } from "@/lib/supabase/admin";

const UNIQUE_VIOLATION = "23505";
const NAME_MAX = 20;
const CODE_TRIES = 5;
const WEEKDAY_NAMES = ["일", "월", "화", "수", "목", "금", "토"];

type ScheduleInput = Pick<ClassSchedule, "weekday" | "start_time" | "end_time">;

/** "HH:MM" 또는 "HH:MM:SS"를 하루의 분으로. 형식이 틀리면 null */
function toMinutes(value: unknown): number | null {
  if (typeof value !== "string") return null;
  const match = /^([01]\d|2[0-3]):([0-5]\d)(?::00)?$/.exec(value.trim());
  if (!match) return null;
  return Number(match[1]) * 60 + Number(match[2]);
}

function toTimeText(minutes: number) {
  const h = String(Math.floor(minutes / 60)).padStart(2, "0");
  const m = String(minutes % 60).padStart(2, "0");
  return `${h}:${m}`;
}

export async function POST(request: Request) {
  const auth = await requireRole(["teacher"]);
  if (!auth.ok) return auth.response;
  const { user } = auth;

  // 1. 보낸 값 검사
  const body = await request.json().catch(() => null);
  const name = typeof body?.name === "string" ? body.name.trim() : "";
  if (!name) return fail("INVALID_INPUT", "반 이름을 입력해 주세요");
  if (name.length > NAME_MAX) return fail("INVALID_INPUT", `반 이름은 ${NAME_MAX}자 이하로 입력해 주세요`);

  const rawSchedules: unknown = body?.schedules;
  if (!Array.isArray(rawSchedules) || rawSchedules.length === 0) {
    return fail("INVALID_INPUT", "수업 요일과 시간을 하나 이상 입력해 주세요");
  }
  if (rawSchedules.length > 7) return fail("INVALID_INPUT", "수업은 요일마다 하나씩, 최대 7개까지 넣을 수 있어요");

  const schedules: { weekday: number; start: number; end: number }[] = [];
  for (const item of rawSchedules) {
    const weekday: unknown = item?.weekday;
    if (typeof weekday !== "number" || !Number.isInteger(weekday) || weekday < 0 || weekday > 6) {
      return fail("INVALID_INPUT", "수업 요일이 올바르지 않아요");
    }
    const start = toMinutes(item?.start_time);
    const end = toMinutes(item?.end_time);
    if (start === null || end === null) return fail("INVALID_INPUT", "수업 시각은 00:00 형식으로 입력해 주세요");
    if (end <= start) {
      return fail("INVALID_INPUT", `${WEEKDAY_NAMES[weekday]}요일 수업의 끝나는 시각이 시작 시각보다 늦어야 해요`);
    }
    if (schedules.some((s) => s.weekday === weekday)) {
      return fail("INVALID_INPUT", `${WEEKDAY_NAMES[weekday]}요일이 두 번 들어갔어요. 한 반은 하루에 수업 1번이에요`);
    }
    schedules.push({ weekday, start, end });
  }

  // 2. 같은 선생님의 다른 반과 시간이 겹치는지 (같은 요일, 끝과 시작이 맞닿는 것은 겹침 아님)
  const admin = createAdminClient();
  const { data: myClasses, error: classError } = await admin
    .from("classes")
    .select("id, name")
    .eq("teacher_id", user.id)
    .overrideTypes<Pick<Class, "id" | "name">[], { merge: false }>();
  if (classError) return fail("SERVER_ERROR", "잠시 후 다시 시도해 주세요");

  if (myClasses && myClasses.length > 0) {
    const { data: existing, error: scheduleError } = await admin
      .from("class_schedules")
      .select("class_id, weekday, start_time, end_time")
      .in(
        "class_id",
        myClasses.map((c) => c.id),
      )
      .overrideTypes<Pick<ClassSchedule, "class_id" | "weekday" | "start_time" | "end_time">[], { merge: false }>();
    if (scheduleError) return fail("SERVER_ERROR", "잠시 후 다시 시도해 주세요");

    for (const s of schedules) {
      const clash = (existing ?? []).find((e) => {
        if (e.weekday !== s.weekday) return false;
        const eStart = toMinutes(e.start_time);
        const eEnd = toMinutes(e.end_time);
        return eStart !== null && eEnd !== null && s.start < eEnd && eStart < s.end;
      });
      if (clash) {
        const other = myClasses.find((c) => c.id === clash.class_id)?.name ?? "다른 반";
        return fail("INVALID_INPUT", `${WEEKDAY_NAMES[s.weekday]}요일 수업 시간이 '${other}' 반과 겹쳐요`);
      }
    }
  }

  // 3. 초대 코드를 만들어 classes 저장 (코드가 이미 있으면 새 코드로 다시 시도)
  let created: Pick<Class, "id" | "invite_code"> | null = null;
  for (let i = 0; i < CODE_TRIES && !created; i++) {
    const { data: code, error: codeError } = await admin.rpc("generate_code");
    if (codeError || typeof code !== "string") return fail("SERVER_ERROR", "잠시 후 다시 시도해 주세요");

    const { data, error } = await admin
      .from("classes")
      .insert({ teacher_id: user.id, name, invite_code: code })
      .select("id, invite_code")
      .single<Pick<Class, "id" | "invite_code">>();
    if (error && error.code !== UNIQUE_VIOLATION) return fail("SERVER_ERROR", "잠시 후 다시 시도해 주세요");
    created = data;
  }
  if (!created) return fail("SERVER_ERROR", "잠시 후 다시 시도해 주세요");
  const classId = created.id;

  // 4. class_schedules 저장. 실패하면 방금 만든 반을 지움 (시간표는 cascade로 같이 지워짐)
  const rows: (ScheduleInput & { class_id: string })[] = schedules.map((s) => ({
    class_id: classId,
    weekday: s.weekday,
    start_time: toTimeText(s.start),
    end_time: toTimeText(s.end),
  }));
  const { error: saveError } = await admin.from("class_schedules").insert(rows);
  if (saveError) {
    await admin.from("classes").delete().eq("id", classId);
    return fail("SERVER_ERROR", "잠시 후 다시 시도해 주세요");
  }

  return ok({ class_id: classId, invite_code: created.invite_code });
}
