# 이음 — AI가 코딩할 때 지킬 규칙

학원 수업을 학생의 복습 습관으로 이어주는 학원용 AI 학습코치 웹앱입니다(고2 수학). 4명이 각자 바이브 코딩을 하므로, **이 파일의 규칙을 벗어나는 코드는 만들지 않습니다.** 규칙과 다른 작업이 필요하면 코드를 고치기 전에 멈추고 사용자에게 먼저 물어봅니다.

기준 문서(최종본, 2026.12.04): [`docs/feature-spec.md`](docs/feature-spec.md)(기능 명세서, 무엇을 만드나), [`docs/architecture-spec.md`](docs/architecture-spec.md)(아키텍처·통일 명세서, 어떻게 만드나). 이 파일은 그 요약입니다.

**작업 전에 원본의 해당 부분을 먼저 읽습니다.** 기능을 만들 때는 `docs/feature-spec.md`에서 그 기능 ID(예: `S3-05`)가 있는 화면 절과 8장(시각·계산 규칙)을, 테이블·API·권한·AI·시간 규칙이 걸리면 `docs/architecture-spec.md`에서 해당 장(6 DB, 7 RLS, 8 API, 9 AI, 10 시간·예약 작업)을 읽습니다.

@AGENTS.md

## 0. 명세서와 코드가 다를 때 (가장 먼저 지킬 것)

명세서가 코드보다 먼저입니다(통일 명세서 12장 "명세서와 코드를 함께 고치는 규칙").

- 명세서에는 **두 사람 이상의 코드가 맞물리는 약속**만 적습니다: 기능이 하는 일과 화면 동작, 화면·API·AI 함수·DB 사이에 주고받는 값의 모양과 뜻, API 오류 코드와 조건, 테이블·권한. 다른 담당자가 몰라도 되는 내부 처리(저장 순서, 실패 시 되돌리기, 재시도, API 밖으로 나가지 않는 오류 구분 등)는 담당자가 정하고 **코드 주석**에 무엇을 왜 했는지 한 줄 남깁니다. 이때는 멈추거나 명세서를 고치지 않습니다. 헷갈리면 "다른 담당자가 모르고 코딩하면 어긋나는가?"로 판단합니다 (통일 명세서 12장).
- 약속이 명세서와 달라야 하거나, 명세서에 없거나 모호하거나 틀린 곳을 발견하면 **코드를 고치기 전에 멈추고 사용자에게 알립니다.** 빈칸을 추측으로 채우지 않습니다.
- 사용자에게 GitHub 이슈(제목 `[명세서] 기능ID 내용`)로 팀에 공유하라고 안내합니다.
- 결정되면 **같은 PR에서 코드와 명세서를 함께 고칩니다.** 무엇을 만드는지가 바뀌면 `docs/feature-spec.md`, 어떻게 만드는지가 바뀌면 `docs/architecture-spec.md`, 요약이 바뀌면 이 파일도 고치고, 고친 명세서의 부록(변경 이력)에 날짜와 한 줄을 추가합니다.
- 기능 명세서 9장(만들지 않는 것)에 있는 기능은 만들지 않습니다. 화면에 버튼도 두지 않습니다.

## 1. 기술 스택 (이것만 씀)

- Next.js 16 (App Router) + TypeScript + Tailwind CSS, Supabase(DB·로그인·Storage), Vercel(배포), Supabase pg_cron(예약 작업), Anthropic Claude(AI, `@anthropic-ai/sdk`), npm
- 쓰지 않는 것: Pages Router, 별도 백엔드 서버(Express 등), 다른 DB, 다른 스타일 도구, 상태 관리 라이브러리(Redux 등), Vercel Cron(`vercel.json`)
- **새 라이브러리를 설치하지 않습니다.** 꼭 필요하면 설치하기 전에 사용자에게 묻습니다. (`@anthropic-ai/sdk`는 명세서에 정해진 라이브러리로 이미 설치되어 있습니다.)
- Next.js 16에서는 `middleware.ts`가 `proxy.ts`로 이름이 바뀌었습니다. Cache Components는 꺼 두었습니다(`next.config.ts`).

## 2. 담당 폴더 (자기 폴더만 수정)

| 폴더·파일 | 담당 | 하는 일 |
| --- | --- | --- |
| `app/(auth)`, `app/teacher`, `app/student`, `app/parent`, `components/` | 희찬 | 화면 |
| `app/api/`, `lib/api/`, `lib/supabase/`, `lib/utils/`, `docs/`, `CLAUDE.md` | 휘성 | 서버 API(예약 작업 API 포함), 공통 설정, 배포, 명세서 |
| `lib/ai/`, `proxy.ts`, `supabase/cron.sql` | 문기 | AI 프롬프트·함수, 화면 이동(로그인·역할·동의), 예약 작업 실행 설정 |
| `lib/db/`, `types/`, `supabase/migrations/`, `supabase/seed.sql`, `scripts/` | 건호 | DB 테이블·권한·DB 함수·조회 함수·가짜 데이터 |

- 사용자가 자기 담당이 아닌 폴더를 고치라고 하면, 고치지 말고 "담당자에게 요청할 내용"을 정리해 줍니다. (예외: 0장 규칙에 따라 같은 PR에서 고치는 `docs/` 명세서)
- 공통 파일(`types/`, `lib/supabase/`, `lib/utils/time.ts`, `proxy.ts`, `supabase/cron.sql`, `CLAUDE.md`, `docs/`, `package.json`)을 바꾸는 PR은 관리자(휘성)가 확인합니다.

## 3. 화면 코드와 주소

| 화면 | 주소 | 파일 |
| --- | --- | --- |
| COM-01 로그인·가입 | `/login`, `/signup` | `app/(auth)/…` |
| T0 선생님 홈(2주 달력) | `/teacher` | `app/teacher/page.tsx` |
| T1 수업 기록 | `/teacher/record/[classId]/[date]` | `app/teacher/record/[classId]/[date]/page.tsx` |
| T2 반 학습 현황 | `/teacher/lessons/[lessonId]/insight` | `app/teacher/lessons/[lessonId]/insight/page.tsx` |
| T3 반 관리 | `/teacher/classes` | `app/teacher/classes/page.tsx` |
| S0 학생 홈(1주 달력) | `/student` | `app/student/page.tsx` |
| S1 첫 실행·동의·동의 대기 | `/student/onboarding` | `app/student/onboarding/page.tsx` |
| S2 계획 / S3 복습 / S4 회고 | `/student/lessons/[lessonId]/plan`, `/review`, `/reflect` | `app/student/lessons/[lessonId]/…` |
| 기록 보기(읽기 전용) | `/student/lessons/[lessonId]/history` | `app/student/lessons/[lessonId]/history/page.tsx` |
| P1 자녀 연결·동의 | `/parent/consent` | `app/parent/consent/page.tsx` |
| P2 주간 리포트(학부모 홈) | `/parent` | `app/parent/page.tsx` |

기능 ID(예: `S3-05`)는 기능 명세서의 번호입니다. 커밋·PR·코드 주석에 같은 ID를 씁니다. 학생이 S0에서 수업을 누르면 진행 상태(`done`·`closed`→기록 보기, `reflect`→S4, `review`→S3, `plan`→S2, `locked`→열리지 않음)에 따라 이동합니다(통일 명세서 10장).

## 4. 요청 경로 (데이터는 이 3가지 길로만)

1. **화면 → `lib/db` 함수 → Supabase**: 자기 데이터를 읽고 쓰는 일. 권한과 마감은 DB의 RLS·트리거가 막습니다.
2. **화면 → 서버 API(`/api/...`) → Supabase·AI**: AI 호출, 코드로 다른 사람 데이터 찾기, 여러 테이블을 한꺼번에 바꾸기. 서버 API는 `app/api/`의 11개뿐입니다.
3. **예약 작업 → 서버 API**: Supabase pg_cron(`supabase/cron.sql`)이 `/api/cron/insights`(10분마다, 반 현황), `/api/cron/weekly`(일요일 21:00~23:50 10분마다, 주간 리포트)를 부릅니다.

지켜야 할 것:
- 화면 파일에서 Supabase(`@supabase/*`, `lib/supabase/*`)를 직접 부르지 않습니다. 화면은 `@/lib/db`의 함수나 `fetch("/api/...")`만 씁니다.
  - 예외: 로그인·가입·로그아웃(`supabase.auth.signUp`·`signInWithPassword`·`signOut`)만 화면(`app/(auth)`, `components/RoleHeader.tsx`)에서 `lib/supabase/client.ts`로 직접 부릅니다. 테이블 데이터는 이때도 `lib/db`나 `/api`로만 다룹니다.
- 화면에서 AI를 직접 부르지 않습니다. AI는 서버 API 안에서 `@/lib/ai` 함수로만 부릅니다.
- `lib/supabase/admin.ts`(관리자 키)는 서버 API에서만 씁니다. 관리자 키는 RLS를 건너뛰므로 API 안에서 `requireRole()`로 권한을, 학생용 API는 `requireStudentCanWrite()`로 쓰기 조건을 직접 확인합니다.
- `proxy.ts`는 화면 이동만 정합니다. 같은 조건을 RLS와 서버 API가 다시 검사합니다.

## 5. 화면 규칙 (희찬)

- 모든 화면은 맨 위에 `"use client"`를 씁니다. 주소의 값(`lessonId` 등)은 `useParams()`로 읽습니다.
- 데이터는 `@/lib/db` 함수 또는 `/api` 호출로만 가져옵니다. 함수가 아직 없으면 같은 모양의 가짜 데이터를 화면 파일 안에 두고 먼저 만듭니다.
- `@/lib/db` 함수는 실패하면 화면에 보여 줄 한국어 문장을 `message`에 담은 `Error`를 던집니다. `try/catch`로 받아 `e.message`를 그대로 보여 줍니다 (통일 명세서 8장).
- 두 화면 이상에서 쓰는 부품만 `components/`에 둡니다. 복습 대화 보기는 `components/ReviewHistory.tsx` 하나를 기록 보기와 S4-05가 같이 씁니다.
- AI 표시(COM-06)는 `components/AiBadge.tsx`로만: 'AI'(S2 선택지, S3 대화·힌트·풀이), 'AI·참고용'(T2-02, T2-04, P2-01 AI 요약). 선생님 코멘트에는 붙이지 않습니다.
- 계산할 값이 없으면 0이 아니라 '–'로 표시합니다. 빈 상태 문구는 통일 명세서 4장 "화면 공통 규칙" 표의 문구를 그대로 씁니다.
- 날짜·시각은 한국 시간으로 표시하고 변환은 `lib/utils/time.ts`만 씁니다. 화면 문구는 한국어, 학생·학부모 화면은 휴대폰 크기, 선생님 화면은 PC 크기 기준입니다.

## 6. 서버 API 규칙 (휘성)

- 응답은 `lib/api/response.ts`의 `ok(data)` 또는 `fail(code, message)`로만 합니다. `message`는 화면에 그대로 보여 줄 한국어 문장입니다.
- 오류 코드: `UNAUTHORIZED` `FORBIDDEN` `LOCKED` `INVALID_CODE` `ALREADY_LINKED` `INVALID_INPUT` `HINT_LIMIT` `AI_ERROR` `SERVER_ERROR` (뼈대 단계 전용: `NOT_IMPLEMENTED`)
- 모든 API는 처음에 `requireRole([...])`로 로그인·역할을 확인합니다. 예외: `/api/classes/check`(로그인 없이), 예약 작업(`isCronRequest()`로 확인).
- 학생용 AI·복습 API는 이어서 `lib/api/student.ts`의 `requireStudentCanWrite(lessonId, step)`를 부릅니다. 판단은 DB 함수 `student_can_write()` 하나로만 합니다.
- 각 `route.ts` 맨 위 주석에 보내는 값·돌려받는 값·할 일이 적혀 있습니다. 그 모양을 바꾸려면 0장 규칙대로 명세서부터 고칩니다.
- 학생 가입: `/api/classes/check`로 초대 코드 확인 → `signUp({ options: { data: { role, name, invite_code } } })`. 반 참여는 가입 트리거가 합니다(반 참여 API는 없음).
- 예약 작업 API는 한 번에 처리하는 양을 제한하고(`maxDuration = 60`), 이미 만든 행은 건너뜁니다.

## 7. AI 규칙 (문기)

- `lib/ai/functions/`의 함수 7개(AI-01~07)는 **받은 값만 가지고 답을 만들고 DB를 읽거나 쓰지 않습니다.** 데이터를 모으고 저장하는 일은 서버 API가 합니다.
- 공통 규칙 프롬프트와 안전장치 필터는 `lib/ai/rules.ts`, 모델 이름·과목(`SUBJECT`)·학년(`GRADE`)은 `lib/ai/config.ts` 한 곳에만 둡니다. API 키는 `ANTHROPIC_API_KEY`.
- 학생 이름을 AI에 보내지 않습니다. 필요하면 `pseudonym_id`만 씁니다. AI-07 문장에서는 학생을 '자녀'라고 부릅니다.
- AI가 JSON으로 답하게 하고 `lib/ai/types.ts` 모양인지 검사합니다. 틀리면 한 번 다시 요청, 그래도 틀리면 오류.
- `AI_MOCK=true`이면 `lib/ai/mock.ts`의 가짜 답을 씁니다. 가짜 답의 모양은 `types.ts`와 같아야 합니다.

## 8. 화면 이동과 예약 작업 (문기)

- `proxy.ts`: 로그인 전 → `/login`, 학생은 `is_student_unlocked`가 false면 `/student/onboarding`, 학부모는 자녀 연결·동의 전이면 `/parent/consent`, 다른 역할 화면은 내 홈으로 (통일 명세서 10장 표). 상태는 DB 함수 `get_my_access()` 한 번으로 읽습니다.
- `supabase/cron.sql`: pg_cron + pg_net으로 예약 작업 API를 부릅니다. 배포 주소와 비밀값은 파일에 적지 않고 Supabase Vault(`app_url`, `cron_secret`)에서 읽습니다. 시각은 UTC로 적습니다.

## 9. DB 규칙 (건호)

- 테이블 정의는 `supabase/migrations/`에 있습니다. **이미 실행한 migration 파일은 고치지 않고**, 바꿀 내용은 새 파일(`YYYYMMDDHHMMSS_설명.sql`)로 추가합니다. 테이블을 바꾸기 전에 명세서부터 고치고 팀에 알립니다.
- 테이블 15개: profiles, classes, class_schedules, class_members, parent_links, consents, lessons, plans, review_sessions, review_messages, problems, reflections, teacher_comments, class_insights, weekly_reports
- 모든 테이블에 RLS가 켜져 있습니다. 권한을 넓히는 정책을 함부로 추가하지 않습니다.
- 학생의 쓰기 조건(동의·수업 끝남·회고 마감 전·계획 먼저·끝낸 복습 등)은 DB 함수 `student_can_write(lesson_id, step)` 하나로 판단하고, RLS와 서버 API가 같이 씁니다.
- `lessons`의 시작·끝 시각, 숙제 마감일, 회고 마감(`reflect_deadline`), 반 현황 생성 시각(`insight_at`)은 트리거가 `lesson_times()`로 계산합니다. `lib/utils/time.ts`의 `getLessonTimes()`와 결과가 같아야 하므로 규칙을 바꾸면 두 곳을 같이 고칩니다.
- 학생은 `lessons`를 직접 읽지 못하고 뷰 `lessons_for_students`(수업 내용·강조 포인트 없음, 반에 들어온 날 이후 수업만)만 읽습니다. 강조 포인트는 복습을 끝낸 뒤 `get_reflection_points()`로만 받습니다.
- 선생님은 학생 대화 원문과 사진을 볼 수 없고, 학생 현황은 `get_lesson_overview()`·`get_student_lesson_detail()`로만 봅니다.
- 계획은 한 번에 저장(확정)하고 고칠 수 없습니다. 회고는 저장 후 수정·삭제할 수 없습니다.
- `lessons` 행은 선생님이 T1에서 처음 저장할 때 생깁니다. 달력의 수업은 `class_schedules`로 계산합니다(`lib/utils/time.ts`의 `lessonsFromSchedules`). 한 반은 하루에 수업 1번입니다.

## 10. 이름·시간 규칙

- 코드 이름은 영어: 컴포넌트 `HintButton.tsx`, 함수·변수 `getLessonRecord`, 타입 `Lesson`, 폴더·주소 `weekly-report`, DB 함수 `get_lesson_overview`
- DB 테이블·컬럼은 `snake_case`이고, DB에서 온 데이터와 API로 주고받는 값도 `snake_case` 그대로 씁니다.
- 시각은 DB에 UTC로 저장하고, 화면 표시와 날짜 계산은 한국 시간으로 합니다. **날짜 계산은 `lib/utils/time.ts` 함수만 씁니다.** 한 주는 월요일부터, 리포트 기간은 지난주 일요일 21:00 ~ 이번 주 일요일 21:00입니다.

## 11. 비밀키

- 비밀키는 `.env.local`에만 둡니다(GitHub에 올라가지 않음). 코드·문서·이슈에 키 값을 적지 않습니다.
- `NEXT_PUBLIC_`으로 시작하는 변수만 화면에서 쓸 수 있습니다. 비밀키에는 절대 붙이지 않습니다.

## 12. 작업 순서

1. `git pull`로 `main`을 최신으로 받기
2. 브랜치 만들기: `이니셜/기능ID-짧은설명` (예: `hc/S3-05-hint-button`). 이니셜: 휘성 `hs`, 희찬 `hc`, 문기 `mg`, 건호 `gh`
3. 자기 담당 폴더에서만 코딩 → `npm run dev`로 확인 → `npm run lint`, `npm run build` 통과 확인
4. 명세서와 다른 점이 생겼으면 0장 규칙대로 명세서도 같은 PR에서 고치기
5. 커밋·PR 제목: `[기능ID] 한 일` (예: `[S3-05] 힌트 버튼 추가`). PR 본문 템플릿의 체크리스트를 채웁니다. `main`에 직접 올리지 않고 PR로만 합칩니다. PR을 합치는(Merge) 일은 휘성만 합니다(Vercel 무료 요금제 제한, 통일 명세서 11장). 다른 팀원은 PR을 확인한 뒤 Approve만 누르고 Merge 버튼은 누르지 않습니다.
