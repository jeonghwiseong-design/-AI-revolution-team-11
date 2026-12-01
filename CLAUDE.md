# 이음 — AI가 코딩할 때 지킬 규칙

학원 수업을 학생의 복습 습관으로 이어주는 학원용 AI 학습코치 웹앱입니다. 4명이 각자 바이브 코딩을 하므로, **이 파일의 규칙을 벗어나는 코드는 만들지 않습니다.** 규칙과 다른 작업이 필요하면 코드를 고치기 전에 멈추고 사용자에게 먼저 물어봅니다.

기준 문서: [`docs/feature-spec.md`](docs/feature-spec.md)(기능 명세서, 무엇을 만드나), [`docs/architecture-spec.md`](docs/architecture-spec.md)(아키텍처·통일 명세서, 어떻게 만드나). 이 파일은 그 요약입니다.

**작업 전에 원본의 해당 부분을 먼저 읽습니다.** 기능을 만들 때는 `docs/feature-spec.md`에서 그 기능 ID(예: `S3-05`)가 있는 화면 절을, 테이블·API·권한·AI·시간 규칙이 걸리면 `docs/architecture-spec.md`에서 해당 장(6 DB, 7 RLS, 8 API, 9 AI, 10 시간)을 읽습니다. 이 파일과 원본이 다르면 코드를 고치지 말고 사용자에게 알립니다.

@AGENTS.md

## 1. 기술 스택 (이것만 씀)

- Next.js 16 (App Router) + TypeScript + Tailwind CSS, Supabase(DB·로그인·Storage), Vercel(배포·Cron), npm
- 쓰지 않는 것: Pages Router, 별도 백엔드 서버(Express 등), 다른 DB, 다른 스타일 도구, 상태 관리 라이브러리(Redux 등)
- **새 라이브러리를 설치하지 않습니다.** 꼭 필요하면 설치하기 전에 사용자에게 묻습니다.
- Next.js 16에서는 `middleware.ts`가 `proxy.ts`로 이름이 바뀌었습니다. Cache Components는 꺼 두었습니다(`next.config.ts`).

## 2. 담당 폴더 (자기 폴더만 수정)

| 폴더·파일 | 담당 | 하는 일 |
| --- | --- | --- |
| `app/(auth)`, `app/teacher`, `app/student`, `app/parent`, `components/` | 희찬 | 화면 |
| `app/api/`, `lib/api/`, `lib/supabase/`, `lib/utils/`, `proxy.ts`, `vercel.json`, `docs/` | 휘성 | 서버 API, 예약 작업, 공통 설정, 명세서 |
| `lib/ai/` | 문기 | AI 프롬프트와 AI 함수 |
| `lib/db/`, `types/`, `supabase/`, `scripts/` | 건호 | DB 테이블·권한·조회 함수·가짜 데이터 |

- 사용자가 자기 담당이 아닌 폴더를 고치라고 하면, 고치지 말고 "담당자에게 요청할 내용"을 정리해 줍니다.
- 공통 파일(`types/`, `lib/supabase/`, `proxy.ts`, `CLAUDE.md`, `docs/`, `package.json`)을 바꾸는 PR은 휘성이 확인합니다.

## 3. 화면 코드와 주소

| 화면 | 주소 | 파일 |
| --- | --- | --- |
| COM-01 로그인·가입 | `/login`, `/signup` | `app/(auth)/…` |
| T0 선생님 홈(2주 달력) | `/teacher` | `app/teacher/page.tsx` |
| T1 수업 기록 | `/teacher/record/[classId]/[date]` | `app/teacher/record/[classId]/[date]/page.tsx` |
| T2 반 학습 현황 | `/teacher/lessons/[lessonId]/insight` | `app/teacher/lessons/[lessonId]/insight/page.tsx` |
| T3 반 관리 | `/teacher/classes` | `app/teacher/classes/page.tsx` |
| S0 학생 홈(1주 달력) | `/student` | `app/student/page.tsx` |
| S1 첫 실행·동의 | `/student/onboarding` | `app/student/onboarding/page.tsx` |
| S2 계획 / S3 복습 / S4 회고 | `/student/lessons/[lessonId]/plan`, `/review`, `/reflect` | `app/student/lessons/[lessonId]/…` |
| P1 자녀 연결·동의 | `/parent/consent` | `app/parent/consent/page.tsx` |
| P2 주간 리포트(학부모 홈) | `/parent` | `app/parent/page.tsx` |

기능 ID(예: `S3-05`)는 기능 명세서의 번호입니다. 커밋·PR·코드 주석에 같은 ID를 씁니다.

## 4. 요청 경로 (데이터는 이 3가지 길로만)

1. **화면 → `lib/db` 함수 → Supabase**: 자기 데이터를 읽고 쓰는 일. 권한은 DB의 RLS가 막습니다.
2. **화면 → 서버 API(`/api/...`) → Supabase·AI**: AI 호출, 코드로 다른 사람 데이터 찾기, 여러 테이블을 한꺼번에 바꾸기. 서버 API 목록은 `app/api/` 12개뿐입니다.
3. **예약 작업 → 서버 API**: `/api/cron/daily`(다음 수업 전날 반 분석), `/api/cron/weekly`(일요일 학부모 리포트)

지켜야 할 것:
- 화면 파일에서 Supabase(`@supabase/*`, `lib/supabase/*`)를 직접 부르지 않습니다. 화면은 `@/lib/db`의 함수나 `fetch("/api/...")`만 씁니다.
- 화면에서 AI를 직접 부르지 않습니다. AI는 서버 API 안에서 `@/lib/ai` 함수로만 부릅니다.
- `lib/supabase/admin.ts`(관리자 키)는 서버 API에서만 씁니다. 관리자 키는 RLS를 건너뛰므로 API 안에서 `requireRole()`로 권한을 직접 확인합니다.

## 5. 화면 규칙 (희찬)

- 모든 화면은 맨 위에 `"use client"`를 씁니다. 주소의 값(`lessonId` 등)은 `useParams()`로 읽습니다.
- 데이터는 `@/lib/db` 함수 또는 `/api` 호출로만 가져옵니다. 함수가 아직 없으면 같은 모양의 가짜 데이터를 화면 파일 안에 두고 먼저 만듭니다.
- 두 화면 이상에서 쓰는 부품만 `components/`에 둡니다.
- AI가 만든 문장에는 'AI', 리포트·수업 제안에는 'AI·참고용' 표시를 붙입니다(COM-06).
- 화면 문구는 한국어입니다. 학생·학부모 화면은 휴대폰 크기, 선생님 화면은 PC 크기 기준입니다.

## 6. 서버 API 규칙 (휘성)

- 응답은 `lib/api/response.ts`의 `ok(data)` 또는 `fail(code, message)`로만 합니다. `message`는 화면에 그대로 보여 줄 한국어 문장입니다.
- 오류 코드: `UNAUTHORIZED` `FORBIDDEN` `LOCKED` `INVALID_CODE` `INVALID_INPUT` `HINT_LIMIT` `NO_RECORD` `AI_ERROR` `SERVER_ERROR` (뼈대 단계 전용: `NOT_IMPLEMENTED`)
- 모든 API는 처음에 `requireRole([...])`로 로그인·역할을 확인합니다. 예외: `/api/classes/check`(로그인 없이), 예약 작업(`isCronRequest()`로 확인).
- 각 `route.ts` 맨 위 주석에 보내는 값·돌려받는 값·할 일이 적혀 있습니다. 그 모양을 바꾸지 않습니다.
- 학생 가입 순서: `/api/classes/check`로 초대 코드 확인 → 계정 만들기 → `/api/classes/join`

## 7. AI 규칙 (문기)

- `lib/ai/functions/`의 함수 7개(AI-01~07)는 **받은 값만 가지고 답을 만들고 DB를 읽거나 쓰지 않습니다.** 데이터를 모으고 저장하는 일은 서버 API가 합니다.
- 공통 규칙 프롬프트는 `lib/ai/rules.ts`, 모델 이름은 `lib/ai/config.ts` 한 곳에만 둡니다(모델 미정).
- 학생 이름을 AI에 보내지 않습니다. 필요하면 `pseudonym_id`만 씁니다.
- AI가 JSON으로 답하게 하고 `lib/ai/types.ts` 모양인지 검사합니다. 틀리면 한 번 다시 요청, 그래도 틀리면 오류.
- `AI_MOCK=true`이면 `lib/ai/mock.ts`의 가짜 답을 씁니다. 가짜 답의 모양은 `types.ts`와 같아야 합니다.

## 8. DB 규칙 (건호)

- 테이블 정의는 `supabase/migrations/`에 있습니다. **이미 실행한 migration 파일은 고치지 않고**, 바꿀 내용은 새 파일(`YYYYMMDDHHMMSS_설명.sql`)로 추가합니다. 테이블을 바꾸기 전에 명세서부터 고치고 팀에 알립니다.
- 테이블 14개: profiles, classes, class_schedules, class_members, parent_links, consents, lessons, plans, review_sessions, review_messages, problems, reflections, class_insights, weekly_reports
- 모든 테이블에 RLS가 켜져 있습니다. 권한을 넓히는 정책을 함부로 추가하지 않습니다.
- 학생은 `lessons`를 직접 읽지 못하고 뷰 `lessons_for_students`(수업 내용·강조 포인트 없음)만 읽습니다. 강조 포인트는 복습을 마친 뒤 `get_reflection_points()`로만 받습니다.
- 회고(`reflections`)는 저장 후 수정·삭제할 수 없습니다.
- `lessons` 행은 선생님이 T1에서 처음 저장할 때 생깁니다. 달력의 수업은 `class_schedules`로 계산합니다(`lib/utils/time.ts`의 `lessonsFromSchedules`).
- 한 반은 하루에 수업 1번입니다. 수업은 (반, 날짜)로 구분합니다.

## 9. 이름·시간 규칙

- 코드 이름은 영어: 컴포넌트 `HintButton.tsx`, 함수·변수 `getLessonRecord`, 타입 `Lesson`, 폴더·주소 `weekly-report`
- DB 테이블·컬럼은 `snake_case`이고, DB에서 온 데이터와 API로 주고받는 값도 `snake_case` 그대로 씁니다.
- 시각은 DB에 UTC로 저장하고, 화면 표시와 날짜 계산은 한국 시간으로 합니다. **날짜 계산은 `lib/utils/time.ts` 함수만 씁니다.** 한 주는 월요일부터 시작합니다.

## 10. 비밀키

- 비밀키는 `.env.local`에만 둡니다(GitHub에 올라가지 않음). 코드·문서·이슈에 키 값을 적지 않습니다.
- `NEXT_PUBLIC_`으로 시작하는 변수만 화면에서 쓸 수 있습니다. 비밀키에는 절대 붙이지 않습니다.

## 11. 작업 순서

1. `git pull`로 `main`을 최신으로 받기
2. 브랜치 만들기: `이니셜/기능ID-짧은설명` (예: `hc/S3-05-hint-button`). 이니셜: 휘성 `hs`, 희찬 `hc`, 문기 `mg`, 건호 `gh`
3. 자기 담당 폴더에서만 코딩 → `npm run dev`로 확인 → `npm run lint`, `npm run build` 통과 확인
4. 커밋·PR 제목: `[기능ID] 한 일` (예: `[S3-05] 힌트 버튼 추가`). `main`에 직접 올리지 않고 PR로만 합칩니다.
