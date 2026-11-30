// 개발용 테스트 계정 6개를 만듭니다. (담당: 건호)
// 실행: node --env-file=.env.local scripts/create-test-users.mjs
// 필요한 값: .env.local 의 NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY
// 계정이 이미 있으면 건너뜁니다. 만든 뒤 supabase/seed.sql 을 SQL Editor에서 실행하세요.

import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !serviceKey) {
  console.error(".env.local 에 NEXT_PUBLIC_SUPABASE_URL 과 SUPABASE_SERVICE_ROLE_KEY 를 넣어 주세요.");
  process.exit(1);
}

const PASSWORD = "ieum1234!";
const USERS = [
  { email: "teacher1@ieum.test", role: "teacher", name: "김선생" },
  { email: "student1@ieum.test", role: "student", name: "이학생" },
  { email: "student2@ieum.test", role: "student", name: "박학생" },
  { email: "student3@ieum.test", role: "student", name: "최학생" }, // 동의 전(잠금) 상태 확인용
  { email: "parent1@ieum.test", role: "parent", name: "이학부모" },
  { email: "parent2@ieum.test", role: "parent", name: "박학부모" },
];

const admin = createClient(url, serviceKey, { auth: { persistSession: false } });

for (const u of USERS) {
  const { error } = await admin.auth.admin.createUser({
    email: u.email,
    password: PASSWORD,
    email_confirm: true,
    user_metadata: { role: u.role, name: u.name },
  });
  if (error && !/already/i.test(error.message)) {
    console.error(`실패: ${u.email} — ${error.message}`);
    process.exitCode = 1;
  } else {
    console.log(`${error ? "이미 있음" : "생성"}: ${u.email} (${u.role})`);
  }
}
console.log(`\n비밀번호는 모두 ${PASSWORD} 입니다. 이제 supabase/seed.sql 을 실행하세요.`);
