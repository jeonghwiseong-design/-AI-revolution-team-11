// 개발용 테스트 계정 6개와 테스트 반을 만듭니다. (담당: 건호)
// 실행: node --env-file=.env.local scripts/create-test-users.mjs
// 필요한 값: .env.local 의 NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY
// 계정·반이 이미 있으면 건너뜁니다. 만든 뒤 supabase/seed.sql 을 SQL Editor에서 실행하세요.
//
// 순서가 중요합니다: 학생은 가입할 때 초대 코드로 반에 들어가므로(가입 트리거, 명세서 6장)
// 선생님 → 반(초대 코드 TESTAB) → 학생 → 학부모 순서로 만듭니다.

import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !serviceKey) {
  console.error(".env.local 에 NEXT_PUBLIC_SUPABASE_URL 과 SUPABASE_SERVICE_ROLE_KEY 를 넣어 주세요.");
  process.exit(1);
}

const PASSWORD = "ieum1234!";
const INVITE_CODE = "TESTAB";
const admin = createClient(url, serviceKey, { auth: { persistSession: false } });

async function createUser(email, role, name, extra = {}) {
  const { data, error } = await admin.auth.admin.createUser({
    email,
    password: PASSWORD,
    email_confirm: true,
    user_metadata: { role, name, ...extra },
  });
  if (error && !/already/i.test(error.message)) {
    console.error(`실패: ${email} — ${error.message}`);
    process.exit(1);
  }
  console.log(`${error ? "이미 있음" : "생성"}: ${email} (${role})`);
  return data?.user?.id ?? null;
}

// 1. 선생님
await createUser("teacher1@ieum.test", "teacher", "김선생");
const { data: users } = await admin.auth.admin.listUsers();
const teacherId = users.users.find((u) => u.email === "teacher1@ieum.test")?.id;

// 2. 테스트 반 (고2 수학A, 화·목 19:00~21:00). 이미 있으면 그대로 씀
const { data: existing } = await admin.from("classes").select("id").eq("invite_code", INVITE_CODE).maybeSingle();
if (!existing) {
  const { data: created, error } = await admin
    .from("classes")
    .insert({ teacher_id: teacherId, name: "고2 수학A", invite_code: INVITE_CODE })
    .select("id")
    .single();
  if (error) {
    console.error(`반 만들기 실패 — ${error.message}`);
    process.exit(1);
  }
  const { error: scheduleError } = await admin.from("class_schedules").insert([
    { class_id: created.id, weekday: 2, start_time: "19:00", end_time: "21:00" },
    { class_id: created.id, weekday: 4, start_time: "19:00", end_time: "21:00" },
  ]);
  if (scheduleError) {
    console.error(`시간표 만들기 실패 — ${scheduleError.message}`);
    process.exit(1);
  }
  console.log(`생성: 반 고2 수학A (초대 코드 ${INVITE_CODE})`);
} else {
  console.log(`이미 있음: 반 (초대 코드 ${INVITE_CODE})`);
}

// 3. 학생 (가입 트리거가 초대 코드로 반 참여까지 처리)
await createUser("student1@ieum.test", "student", "이학생", { invite_code: INVITE_CODE });
await createUser("student2@ieum.test", "student", "박학생", { invite_code: INVITE_CODE });
await createUser("student3@ieum.test", "student", "최학생", { invite_code: INVITE_CODE }); // 동의 전(잠금) 확인용

// 4. 학부모
await createUser("parent1@ieum.test", "parent", "이학부모");
await createUser("parent2@ieum.test", "parent", "박학부모");

console.log(`\n비밀번호는 모두 ${PASSWORD} 입니다. 이제 supabase/seed.sql 을 실행하세요.`);
