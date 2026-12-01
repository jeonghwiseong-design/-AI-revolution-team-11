# 이음 아키텍처·통일 명세서

작성: 휘성 · 2026-11-24 · 팀 구글독스 「이음 아키텍처·통일 명세서」와 같은 내용 (바꿀 때는 둘 다 고침)

기준 문서: [이음 기능 명세서](feature-spec.md)

## 0. 문서 안내

이 문서는 4명이 각자 바이브 코딩을 해도 코드가 하나로 맞물리도록 정한 **공통 약속**입니다. 기능은 기능 명세서를, 만드는 방법은 이 문서를 따릅니다.

| 항목 | 내용 |
| --- | --- |
| 쓰는 법 | AI에게 코딩을 시킬 때 이 문서의 규칙을 따르게 합니다. 핵심 규칙은 저장소의 `CLAUDE.md`에 요약해 AI가 자동으로 읽고, 세부 내용은 이 파일(`docs/architecture-spec.md`)을 찾아 읽습니다 |
| 바꾸는 법 | 테이블, API 주소, 폴더 구조를 바꾸고 싶으면 코드보다 이 문서를 먼저 고치고 팀에 알립니다 |
| 관리자 | 휘성 |

**담당 분야**

| 담당 | 분야 | 하는 일 |
| --- | --- | --- |
| 휘성 | 백엔드 | 서버 API, 자동 실행(예약 작업), 배포 |
| 희찬 | 프론트엔드 | 화면 11종(T0\~T3, S0\~S4, P1\~P2), 로그인·가입, 공통 화면 부품 |
| 문기 | AI | 프롬프트와 AI 호출 함수 (AI-01\~07) |
| 건호 | 데이터베이스 | 테이블, 접근 권한(RLS), 조회·저장 함수, 가짜 데이터 |

## 1. 전체 구조

이음은 하나의 Next.js 프로젝트입니다. 화면과 서버 API가 같이 들어 있고, 데이터는 Supabase에, AI는 외부 AI API에 있습니다.

```text
[화면] app/(auth)·teacher·student·parent, components/ ─ 희찬
   │
   ├─① lib/db 함수 (건호) ─────────────────────────> Supabase (DB·로그인·Storage, RLS로 권한 확인)
   │
   └─② fetch("/api/...") ─> 서버 API app/api/ (휘성) ─┬─ 관리자 키 ──> Supabase
                                                      └─ lib/ai (문기) ──> 외부 AI API
③ Vercel Cron ─> /api/cron/daily, /api/cron/weekly (휘성) ─> 위와 같은 서버 API 경로
```

괄호 안은 담당자입니다. ①②③은 2장의 요청 경로이고, 서버 API만 관리자 키로 Supabase에 쓰고 `lib/ai`를 통해 AI를 부릅니다.

## 2. 요청 경로 규칙

화면이 데이터를 다루는 길은 3가지뿐입니다. 단순한 조회·저장은 DB로 직접 가고, AI·비밀키·권한 검사가 필요한 일은 반드시 서버 API를 거칩니다.

| 경로 | 언제 | 예시 | 만드는 사람 |
| --- | --- | --- | --- |
| ① 화면 → `lib/db` 함수 → Supabase | 자기 데이터를 읽고 쓰는 일. 권한은 RLS(7장)가 막음 | 달력 조회(T0·S0), 수업 기록 작성(T1), 계획 저장(S2-03), 문제 사진 업로드(S3-04), 회고(S4), 현황·리포트 조회(T2·P2) | 건호(함수), 희찬(호출) |
| ② 화면 → 서버 API → Supabase·AI | AI 호출, 코드로 다른 사람 데이터 찾기, 여러 테이블을 한꺼번에 바꾸기 | 반 만들기(T3-01), 반 참여, 학부모 연결, 동의, AI 계획 질문·대화·힌트·풀이, 복습 마치기 | 휘성(API), 문기(AI 함수) |
| ③ 예약 작업 → 서버 API | 정해진 시각에 자동 실행 | 반 분석(다음 수업 전날), 학부모 리포트(일요일) | 휘성 |

**지켜야 할 것**

- 화면 파일에서 Supabase를 직접 부르지 않습니다. 항상 `lib/db` 함수나 `/api` 주소를 통해서만 데이터를 다룹니다.
- 화면에서 AI API를 직접 부르지 않습니다. AI는 서버 API를 거쳐야만 호출합니다.
- 어느 길인지 헷갈리면 8장 API 목록에 있으면 ②, 없으면 ①입니다.

## 3. 기술 스택

아래 도구만 씁니다. 버전은 뼈대를 만들 때의 안정 버전으로 고정하고, `package.json`에 적힌 버전이 기준입니다.

| 구분 | 사용 | 설명 |
| --- | --- | --- |
| 언어 | TypeScript | 자료형을 검사해 실수를 미리 잡음 |
| 화면·서버 | Next.js (App Router) | 화면과 서버 API를 한 프로젝트에서 만듦. Next.js 16 사용. Cache Components는 끄고, 화면은 모두 "use client"로 만들며 주소의 값은 useParams()로 읽음 |
| 디자인 | Tailwind CSS | 클래스 이름만으로 스타일을 줌. 별도 CSS 파일은 만들지 않음 |
| DB·로그인·파일 | Supabase (PostgreSQL, Auth, Storage) | 테이블, 로그인, 문제 사진 보관 |
| 배포·예약 실행 | Vercel, Vercel Cron | GitHub에 올리면 자동 배포, 예약 작업 실행 |
| AI | 모델 미정 | 결정되면 `lib/ai/config.ts` 한 곳에만 적음 |
| 패키지 관리 | npm | 설치 명령은 `npm install` 하나로 통일 |
| 코드 저장 | GitHub | 저장소 1개, `main` 브랜치가 배포 기준 |

**쓰지 않는 것**: Pages Router, 별도 백엔드 서버(Express 등), 다른 DB, 다른 스타일 도구, 상태 관리 라이브러리(Redux 등). AI가 이런 것을 설치하자고 하면 거절하고, 새 라이브러리가 필요하면 팀에 먼저 공유합니다.

## 4. 폴더 구조와 담당

각자 **자기 담당 폴더만** 수정합니다. 화면 코드(T0\~T3, S0\~S4, P1\~P2)가 폴더 이름에 그대로 대응합니다.

```
ieum/
├─ app/                                  화면과 서버 API
│  ├─ (auth)/login, signup/             로그인·가입 (COM-01)        희찬
│  ├─ teacher/                           선생님 화면                  희찬
│  │  ├─ page.tsx                        T0 홈 (2주 달력)
│  │  ├─ record/[classId]/[date]/        T1 수업 기록
│  │  ├─ lessons/[lessonId]/insight/     T2 반 학습 현황
│  │  └─ classes/                        T3 반 관리
│  ├─ student/                           학생 화면                    희찬
│  │  ├─ page.tsx                        S0 홈 (1주 달력)
│  │  ├─ onboarding/                     S1 첫 실행·동의·동의 대기
│  │  ├─ lessons/[lessonId]/plan/        S2 계획
│  │  ├─ lessons/[lessonId]/review/      S3 복습
│  │  └─ lessons/[lessonId]/reflect/     S4 회고
│  ├─ parent/                            학부모 화면                  희찬
│  │  ├─ page.tsx                        P2 주간 리포트
│  │  └─ consent/                        P1 자녀 연결·동의
│  └─ api/                               서버 API (8장)              휘성
├─ components/                           화면 공통 부품               희찬
├─ lib/
│  ├─ api/                               API 공통 응답·로그인 확인       휘성
│  ├─ db/                                조회·저장 함수 (8장)         건호
│  ├─ ai/                                AI 함수·프롬프트 (9장)       문기
│  ├─ supabase/                          Supabase 연결 설정            휘성
│  └─ utils/                             날짜·시간 등 공통 함수       휘성
├─ types/                                공통 타입 (DB 타입 포함)       건호
├─ supabase/
│  ├─ migrations/                        테이블·RLS 정의 SQL           건호
│  └─ seed.sql                           가짜 데이터                   건호
├─ scripts/create-test-users.mjs         테스트 계정 만들기           건호
├─ proxy.ts                              로그인·역할·동의 확인        휘성
├─ vercel.json                           예약 작업 시각               휘성
├─ docs/                                명세서 원본 (기능·아키텍처)    휘성
├─ CLAUDE.md                             AI가 읽는 공통 규칙            휘성
└─ .env.local                            비밀키 (GitHub에 올리지 않음)
```

| 규칙 | 내용 |
| --- | --- |
| 담당 폴더 | 위 트리의 오른쪽 이름이 그 폴더의 담당자. 다른 사람 폴더는 읽기만 함 |
| 공통 파일 | `types/`, `lib/supabase/`, `proxy.ts`, `CLAUDE.md`, `package.json`을 바꾸는 PR은 휘성이 확인한 뒤 합침 |
| 화면 부품 | 한 화면에서만 쓰는 부품은 그 화면 폴더 안에, 두 화면 이상에서 쓰면 `components/`에 둠 |

### 폴더별 역할

크게 화면과 서버(`app/`), 화면 부품(`components/`), 기능 모음(`lib/`), DB 설정(`supabase/`), 프로젝트 설정 파일로 나뉩니다.

**`app/` — 화면과 서버 API.** `app/` 안의 폴더 이름이 그대로 웹 주소가 됩니다. 예: `app/teacher/classes/` → `사이트주소/teacher/classes`

| 폴더 | 역할 | 담당 |
| --- | --- | --- |
| `(auth)/login`, `signup` | 로그인·가입 화면. 괄호 친 폴더는 주소에 나타나지 않고 묶음 용도로만 씀 (주소는 `/login`, `/signup`) | 희찬 |
| `teacher/page.tsx` | T0 선생님 홈. `page.tsx`는 그 주소에 들어갔을 때 보이는 화면 파일 | 희찬 |
| `teacher/record/[classId]/[date]/` | T1 수업 기록. 대괄호는 "바뀌는 값"이라 `/teacher/record/반ID/2026-11-24`처럼 열림 | 희찬 |
| `teacher/lessons/[lessonId]/insight/` | T2 반 학습 현황 | 희찬 |
| `teacher/classes/` | T3 반 관리 | 희찬 |
| `student/page.tsx` | S0 학생 홈 | 희찬 |
| `student/onboarding/` | S1 첫 실행·동의·동의 대기 | 희찬 |
| `student/lessons/[lessonId]/plan`, `review`, `reflect` | S2 계획, S3 복습, S4 회고 | 희찬 |
| `parent/page.tsx` | P2 학부모 홈 (주간 리포트) | 희찬 |
| `parent/consent/` | P1 자녀 연결·동의 | 희찬 |
| `api/` | 서버 API (8장). 화면이 아니라 서버에서만 돌아가는 코드라 비밀키를 쓸 수 있음 | 휘성 |

**그 밖의 폴더와 파일**

| 폴더·파일 | 역할 | 담당 |
| --- | --- | --- |
| `components/` | 여러 화면에서 같이 쓰는 부품(버튼, 달력, 카드). 예: T0과 S0이 같은 달력을 쓰면 `components/LessonCalendar.tsx` 하나를 만들어 둘 다 불러 씀 | 희찬 |
| `lib/db/` | DB에서 읽고 저장하는 함수 모음. 화면은 DB를 직접 건드리지 않고 이 함수만 부름 (예: `savePlans()`) | 건호 |
| `lib/ai/` | AI에게 질문하고 답을 받는 함수와 프롬프트. 서버 API만 이걸 부름 (예: `nextHint()`) | 문기 |
| `lib/supabase/` | Supabase에 접속하는 설정 코드. 한 번 만들면 다른 사람은 가져다 쓰기만 함 | 휘성 |
| `lib/utils/` | 여러 곳에서 쓰는 작은 도구 함수. 특히 한국 시간 계산(`time.ts`) | 휘성 |
| `types/` | 데이터의 모양(예: 수업 기록에는 주제·내용·숙제가 있음)을 정의. 4명이 같은 모양을 쓰므로 이름이 어긋나면 TypeScript가 미리 잡아 줌. DB 테이블에서 자동으로 만들 수 있음 | 건호 |
| `supabase/migrations/` | 테이블·RLS·값 제약을 만드는 SQL 파일. DB의 설계도라 실행하면 누구 컴퓨터에서든 같은 DB가 만들어짐 | 건호 |
| `supabase/seed.sql` | 개발용 가짜 데이터를 넣는 파일 (12장) | 건호 |
| `scripts/create-test-users.mjs` | 테스트 계정 6개를 Supabase 공식 기능으로 만드는 스크립트. 먼저 이걸 실행한 뒤 seed.sql로 가짜 데이터를 넣음 | 건호 |
| `proxy.ts` | 모든 페이지에 들어가기 전에 먼저 실행되는 문지기. 로그인, 역할, 동의 여부를 확인하고 아니면 다른 화면으로 보냄. Next.js 16에서 middleware.ts의 이름이 proxy.ts로 바뀐 것 | 휘성 |
| `vercel.json` | 예약 작업(매일·일요일)을 언제 실행할지 적는 파일 | 휘성 |
| `CLAUDE.md` | AI가 코딩을 시작할 때 자동으로 읽는 규칙 파일. 이 명세서의 핵심이 들어감 | 휘성 |
| `docs/` | 기능 명세서(`feature-spec.md`)와 이 명세서(`architecture-spec.md`)의 원본. AI가 세부 내용이 필요할 때 찾아 읽음 | 휘성 |
| `.env.local` | 비밀키를 넣는 파일. 각자 컴퓨터에만 있고 GitHub에는 올라가지 않음 (11장) | 각자 |

**한 기능이 여러 폴더를 거치는 예 — 학생이 힌트 버튼을 누를 때**

1. `app/student/lessons/[lessonId]/review/`의 버튼이 `/api/ai/hint`를 부름 (희찬)
2. `app/api/ai/hint`가 문제 사진과 수업 기록을 모음 (휘성)
3. `lib/ai`의 `nextHint()`가 AI에게 힌트를 받아 옴 (문기)
4. 서버 API가 힌트와 `hints_used`를 DB에 저장하고 화면에 돌려줌 (휘성, 테이블은 건호)
5. 화면에 힌트가 표시됨 (희찬)

## 5. 이름 규칙

코드의 이름은 영어, 화면에 보이는 문구와 커밋 메시지는 한국어입니다. DB에서 온 데이터는 컬럼 이름(snake\_case)을 바꾸지 않고 그대로 씁니다.

| 대상 | 규칙 | 예시 |
| --- | --- | --- |
| 폴더·페이지 주소 | 소문자, 단어 사이 `-` | `lessons`, `weekly-report` |
| 화면 부품(컴포넌트) | 대문자로 시작, 단어마다 대문자 | `HintButton.tsx`, `LessonCalendar.tsx` |
| 함수·변수 | 소문자로 시작, 함수는 동사로 시작 | `getLessonRecord`, `savePlans`, `hintsUsed` |
| 타입 | 대문자로 시작 | `Lesson`, `WeeklyReport` |
| DB 테이블 | 소문자, 단어 사이 `_`, 복수형 | `weekly_reports`, `class_members` |
| DB 컬럼 | 소문자, 단어 사이 `_` | `starts_at`, `hints_used` |
| API 주소 | `/api/` + 소문자, 단어 사이 `-` | `/api/classes/join`, `/api/parent-links` |
| API로 주고받는 값 | DB 컬럼과 같은 방식 | `{ "invite_code": "A1B2C3" }` |
| 브랜치 | `이름이니셜/기능ID-짧은설명` | `hc/S3-05-hint-button` |
| 커밋·PR 제목 | `[기능ID] 한 일` | `[S3-05] 힌트 버튼 추가` |

브랜치 이니셜: 휘성 `hs`, 희찬 `hc`, 문기 `mg`, 건호 `gh`

## 6. DB 테이블

테이블은 14개입니다. 모든 테이블은 `id`(uuid, 자동 생성)와 `created_at`(만든 시각, 자동 입력)을 가지며, 아래 표에서는 이 둘을 생략했습니다. 테이블을 바꾸는 일은 건호만 합니다.

| 묶음 | 테이블 | 담는 것 | 만드는 기능 |
| --- | --- | --- | --- |
| 사람·소속 | `profiles` | 사용자 1명 (역할, 이름) | COM-01 |
| 사람·소속 | `classes` | 반 | T3-01 |
| 사람·소속 | `class_schedules` | 반의 반복 수업 시간 | T3-01 |
| 사람·소속 | `class_members` | 반에 들어온 학생 | COM-04 |
| 사람·소속 | `parent_links` | 학부모와 자녀 연결 | COM-05 |
| 사람·소속 | `consents` | 동의 기록 | S1-01·02, P1-02·03 |
| 수업·학습 | `lessons` | 기록된 수업 1회 | T1 (첫 저장 때 생성) |
| 수업·학습 | `plans` | 날짜별 할 일 | S2-03 |
| 수업·학습 | `review_sessions` | 수업 1회에 대한 복습 1번 | S3, AI-05 |
| 수업·학습 | `review_messages` | 복습 대화 한 줄씩 | S3-02\~06 |
| 수업·학습 | `problems` | 막힌 문제와 힌트·풀이 기록 | S3-04\~06 |
| 수업·학습 | `reflections` | 회고 | S4 |
| 분석·리포트 | `class_insights` | 수업 1회에 대한 반 학습 현황 | AI-06 |
| 분석·리포트 | `weekly_reports` | 학생 1명의 주간 리포트 | AI-07 |

연결 구조: 선생님 → 반 → 수업(`lessons`) → 학생별 계획·복습·회고. 학생은 `class_members`로 반에, 학부모는 `parent_links`로 학생에 연결됩니다.

### 사람·소속

**profiles** — 로그인한 사용자 1명. `id`는 Supabase 로그인 계정의 id와 같음

| 컬럼 | 타입 | 설명 |
| --- | --- | --- |
| `role` | text | `teacher` / `student` / `parent` |
| `name` | text | 이름 |
| `link_code` | text, 중복 불가 | 학생만. 학부모 연결 코드 6자리 (가입 시 자동 생성) |
| `pseudonym_id` | uuid, 중복 불가 | AI에 넘길 때 쓰는 가명 ID (자동 생성) |

가입하면 DB 트리거가 `profiles` 행을 자동으로 만듭니다. `role`과 `name`은 가입 화면에서 넣은 값을 쓰고, 학생이면 `link_code`도 이때 만듭니다. 화면이나 API가 `profiles`에 직접 행을 넣지 않습니다.

**classes** — 반

| 컬럼 | 타입 | 설명 |
| --- | --- | --- |
| `teacher_id` | uuid → profiles | 반을 만든 선생님 |
| `name` | text | 반 이름 (예: 중2 수학A) |
| `grade` | text | 학년 (예: 중2) |
| `invite_code` | text, 중복 불가 | 반 초대 코드 6자리 |

**class\_schedules** — 반의 반복 수업. 월·수 반이면 2줄

| 컬럼 | 타입 | 설명 |
| --- | --- | --- |
| `class_id` | uuid → classes |  |
| `weekday` | smallint | 0=일, 1=월 … 6=토 |
| `start_time` | time | 시작 시각 (한국 시간) |
| `end_time` | time | 끝나는 시각 (한국 시간) |

**class\_members** — 반에 들어온 학생

| 컬럼 | 타입 | 설명 |
| --- | --- | --- |
| `class_id` | uuid → classes |  |
| `student_id` | uuid → profiles, 중복 불가 | 학생 1명은 반 1개에만 |

**parent\_links** — 학부모와 자녀 연결

| 컬럼 | 타입 | 설명 |
| --- | --- | --- |
| `parent_id` | uuid → profiles |  |
| `student_id` | uuid → profiles | 같은 쌍은 한 번만 |

**consents** — 동의 기록

| 컬럼 | 타입 | 설명 |
| --- | --- | --- |
| `user_id` | uuid → profiles | 동의한 사람 (학생 또는 학부모) |
| `student_id` | uuid → profiles | 대상 학생 |
| `type` | text | `ai_notice`, `service`, `parent_report` (S1) / `guardian`, `overseas_transfer` (P1-02) / `ai_improvement` (P1-03) |
| `agreed` | boolean | 동의 여부. `ai_improvement`만 거부(false)가 가능 |

학생의 앱 잠금 해제 조건: ① 학생 본인의 `ai_notice`·`service`·`parent_report`가 모두 `agreed = true` (S1-01·02), ② 학부모의 `guardian`·`overseas_transfer`가 모두 `agreed = true` (P1-02). ①만 끝난 학생은 S1-03 동의 대기 화면에 머물러요.

### 수업·학습

**lessons** — 수업 1회. 선생님이 T1에서 기록을 처음 저장할 때 행이 만들어짐. 기록 전 수업은 테이블에 없고, 달력에는 시간표로 계산해서 보여 줌(10장)

| 컬럼 | 타입 | 설명 |
| --- | --- | --- |
| `class_id` | uuid → classes |  |
| `lesson_date` | date | 수업 날짜. (class\_id, lesson\_date) 중복 불가 |
| `starts_at` | timestamptz | 수업 시작 시각 (시간표에서 계산) |
| `ends_at` | timestamptz | 수업 끝 시각 (시간표에서 계산) |
| `topic` | text | 수업 주제 (학생에게 보임) |
| `content` | text | 수업 내용 (학생에게 안 보임) |
| `points` | text\[\] | 강조 포인트 (학생에게는 회고 화면에서만 보임) |
| `homework` | text | 숙제 범위. 숙제 없음이면 빈 값 |
| `homework_due` | date | 숙제 마감일. 숙제 없음이면 빈 값 |
| `updated_at` | timestamptz | 마지막으로 수정한 시각 |

학생은 `lessons`를 직접 읽지 못하고, `content`·`points`를 **뺀** 뷰 `lessons_for_students`만 읽습니다. 강조 포인트는 회고(S4) 선택지로만 쓰므로, 복습을 마친(`review_sessions.ended_at`이 있는) 학생에게만 DB 함수 `get_reflection_points(lesson_id)`로 돌려줍니다.

**plans** — 학생의 날짜별 할 일

| 컬럼 | 타입 | 설명 |
| --- | --- | --- |
| `student_id` | uuid → profiles |  |
| `lesson_id` | uuid → lessons | 어느 수업의 계획인지 |
| `plan_date` | date | 할 날짜 |
| `task` | text | 할 일 (예: p.42\~43 풀기) |

**review\_sessions** — 수업 1회에 대한 복습. 학생·수업마다 1개

| 컬럼 | 타입 | 설명 |
| --- | --- | --- |
| `student_id` | uuid → profiles |  |
| `lesson_id` | uuid → lessons | (student\_id, lesson\_id) 중복 불가 |
| `summary` | text | AI-05가 쓴 한 줄 요약 |
| `stuck_concepts` | text\[\] | AI-05가 뽑은 막힌 개념 |
| `ended_at` | timestamptz | '회고하러 가기'를 누른 시각 |

**review\_messages** — 복습 대화 한 줄

| 컬럼 | 타입 | 설명 |
| --- | --- | --- |
| `session_id` | uuid → review\_sessions |  |
| `sender` | text | `student` / `ai` |
| `kind` | text | `chat`(정리 대화) / `hint` / `solution` |
| `problem_id` | uuid → problems | 힌트·풀이일 때만 |
| `content` | text | 내용 |

**problems** — 막힌 문제

| 컬럼 | 타입 | 설명 |
| --- | --- | --- |
| `session_id` | uuid → review\_sessions |  |
| `image_path` | text | Storage `problem-images` 버킷 안의 경로: `학생 id/문제 id.jpg` |
| `hints_used` | smallint | 본 힌트 단계 0\~3 |
| `solution_viewed` | boolean | 풀이를 봤는지 |

**reflections** — 회고. 학생·수업마다 1개

| 컬럼 | 타입 | 설명 |
| --- | --- | --- |
| `student_id` | uuid → profiles |  |
| `lesson_id` | uuid → lessons | (student\_id, lesson\_id) 중복 불가 |
| `execution` | text | `done`(다 함) / `half`(절반) / `none`(못 함) |
| `confused_points` | text\[\] | 고른 강조 포인트 태그 |
| `confused_note` | text | 헷갈린 곳 짧은 글 |
| `understanding` | smallint | 이해도 1\~5 |

### 분석·리포트

**class\_insights** — 수업 1회에 대한 반 학습 현황(T2). 만들어진 시점의 기록으로 고정됨

| 컬럼 | 타입 | 설명 |
| --- | --- | --- |
| `lesson_id` | uuid → lessons, 중복 불가 | 분석한 수업 |
| `plan_rate` | smallint | 계획 실행률(%) |
| `review_count` | smallint | 복습한 학생 수 |
| `avg_understanding` | numeric | 평균 이해도 |
| `student_status` | jsonb | 학생별 계획·복습·회고 완료 여부, 실행률, 이해도 (T2-03) |
| `stuck_concepts` | text\[\] | 많이 막힌 개념 상위 3개 |
| `suggestion` | text | 다음 수업 제안 |

**weekly\_reports** — 학부모 주간 리포트(P2)

| 컬럼 | 타입 | 설명 |
| --- | --- | --- |
| `student_id` | uuid → profiles |  |
| `week_start` | date | 그 주 월요일. (student\_id, week\_start) 중복 불가 |
| `plan_rate` | smallint | 계획 실행률(%) |
| `review_count` | smallint | 복습 횟수 |
| `avg_understanding` | numeric | 평균 이해도 |
| `ai_summary` | text | AI-07이 쓴 3\~5문장 |

### 값 제약

화면에서 DB로 바로 저장하는 데이터는 서버가 값을 검사하지 않으므로, 잘못된 값은 DB가 직접 막습니다. 리포트의 재료가 되는 값이라 빠짐없이 걸어야 합니다.

| 테이블 | 제약 |
| --- | --- |
| `reflections` | `execution`은 `done`/`half`/`none`만, `understanding`은 1\~5만, (student\_id, lesson\_id) 중복 불가, **저장 후 수정·삭제 불가** |
| `plans` | `task` 필수. 수정·삭제는 가능 |
| `lessons` | `topic`·`content`·`points` 필수, `content` 300자 이하, `points` 1\~3개, (class\_id, lesson\_date) 중복 불가 |
| `problems` | `hints_used`는 0\~3 |
| `class_schedules` | `weekday`는 0\~6, `end_time`은 `start_time`보다 늦어야 함, (class\_id, weekday) 중복 불가 (한 반은 하루에 수업 1번) |
| `profiles` | `role`은 `teacher`/`student`/`parent`만 |
| `review_messages` | `sender`는 `student`/`ai`, `kind`는 `chat`/`hint`/`solution`만 |
| `consents` | `type`은 6가지 중 하나만, (user\_id, student\_id, type) 중복 불가 |

## 7. 데이터 접근 권한 (RLS)

RLS는 "누가 어떤 행을 읽고 쓸 수 있는지"를 DB가 직접 검사하는 규칙입니다. 화면에서 바로 DB를 쓰는 ① 경로는 이 규칙 덕분에 안전합니다. 모든 테이블에 RLS를 켜고, 아래에 없는 접근은 모두 막습니다.

| 테이블 | 선생님 | 학생 | 학부모 |
| --- | --- | --- | --- |
| `profiles` | 자기 + 자기 반 학생 읽기 | 자기 읽기 | 자기 + 자녀 읽기 |
| `classes`, `class_schedules` | 자기 반 읽기 | 소속 반 읽기 | — |
| `class_members` | 자기 반 읽기 | 자기 행 읽기 | — |
| `parent_links` | — | 자기 행 읽기 | 자기 행 읽기 |
| `consents` | — | 자기 것 읽기 | 자녀 것 읽기 |
| `lessons` | 자기 반 읽기·추가·수정 (수업이 끝난 뒤) | — (뷰로만) | — |
| `lessons_for_students` (뷰) | — | 소속 반 읽기 | — |
| `plans` | — | 자기 것 읽기·쓰기 | — |
| `review_sessions` | — | 자기 것 읽기·추가 | — |
| `review_messages` | — | 자기 것 읽기 | — |
| `problems` | — | 자기 것 읽기·추가 | — |
| `reflections` | — | 자기 것 읽기·추가 (수정 불가) | — |
| `class_insights` | 자기 반 읽기 | — | — |
| `weekly_reports` | — | — | 자녀 것 읽기 |
| Storage `problem-images` | — | 자기 폴더 올리기·읽기 | — |

**추가 규칙**

- 선생님은 학생의 대화 원문(`review_messages`)과 문제 사진을 볼 수 없습니다. 학생 현황은 `class_insights`로만 봅니다.
- 학생의 `plans`·`review_sessions`·`problems`·`reflections` 쓰기는 ① 학부모 동의 완료, ② 그 수업의 `ends_at`이 지남, 두 조건이 모두 맞아야 허용합니다.
- 테이블을 만들거나 연결하는 일(반 만들기·참여, 학부모 연결, 동의, 힌트 단계 올리기, 분석·리포트 저장)은 서버 API가 관리자 키로 합니다. 관리자 키는 RLS를 건너뛰기 때문에, API 안에서 로그인한 사람의 권한을 직접 확인해야 합니다.

## 8. API 목록과 응답 형식

서버 API는 12개입니다. 여기에 없는 데이터 작업은 모두 아래 `lib/db` 함수로 합니다.

### 서버 API (휘성)

| 주소 | 기능 ID | 하는 일 | 보내는 값 | 돌려받는 값 |
| --- | --- | --- | --- | --- |
| `POST /api/classes` | T3-01, COM-03 | 반·시간표 저장, 초대 코드 생성 | `name`, `grade`, `schedules[{weekday, start_time, end_time}]` | `class_id`, `invite_code` |
| `GET /api/classes/check` | COM-01, COM-04 | 학생 가입 전에 초대 코드가 있는지 확인. 없으면 INVALID\_CODE를 돌려주고 화면은 가입을 진행하지 않음. 로그인 없이 호출 | `invite_code` | `class_name` |
| `POST /api/classes/join` | COM-04 | 초대 코드로 반 참여 | `invite_code` | `class_id` |
| `POST /api/parent-links` | COM-05, P1-01 | 연결 코드로 자녀 연결 | `link_code` | `student_id`, `student_name` |
| `POST /api/consents` | S1-01·02, P1-02·03 | 동의 저장 | `student_id`, `items[{type, agreed}]` | `unlocked` (학생 잠금 해제 여부) |
| `POST /api/ai/plan` | S2-02, AI-01 | 계획 질문과 선택지 만들기 | `lesson_id` | `question`, `options[]` |
| `POST /api/ai/review` | S3-02·03, AI-02 | 정리 대화 한 번. `message`가 비어 있고 대화가 없으면 AI의 첫 질문("오늘 뭘 배웠어?")을 돌려줌 | `session_id`, `message`(선택) | `reply` |
| `POST /api/ai/hint` | S3-05, AI-03 | 다음 단계 힌트 (최대 3), `hints_used` 1 올림 | `problem_id` | `level`, `hint` |
| `POST /api/ai/solution` | S3-06, AI-04 | 전체 풀이. `hints_used = 3`일 때만, `solution_viewed` 기록 | `problem_id` | `solution` |
| `POST /api/review/end` | S3-08, AI-05 | 복습 마치기, 요약·막힌 개념·`ended_at` 저장 | `session_id` | `ok` |
| `GET /api/cron/daily` | T2, AI-06 | 매일: 내일 수업이 있는 반 분석 (10장) | — | — |
| `GET /api/cron/weekly` | T2-05, P2, AI-07 | 일요일: 학부모 리포트 생성 (10장) | — | — |

/api/classes/check를 빼고 모든 API는 로그인과 역할을 먼저 확인합니다. 학생 가입은 ① /api/classes/check로 코드 확인 → ② 계정 만들기 → ③ /api/classes/join 순서로 진행합니다. 예약 작업 API는 로그인 대신 `Authorization: Bearer <CRON_SECRET>` 헤더를 확인합니다.

### 응답 형식

모든 API는 아래 두 모양 중 하나로만 답합니다.

```json
{ "ok": true, "data": { "invite_code": "A1B2C3" } }
{ "ok": false, "error": { "code": "LOCKED", "message": "학부모 동의 후 사용할 수 있어요" } }
```

| 오류 코드 | HTTP | 뜻 |
| --- | --- | --- |
| `UNAUTHORIZED` | 401 | 로그인 안 됨 |
| `FORBIDDEN` | 403 | 역할이나 소속이 맞지 않음 |
| `LOCKED` | 403 | 학부모 동의 전이거나 수업이 아직 안 끝남 |
| `INVALID_CODE` | 404 | 초대 코드·연결 코드가 없음 |
| `INVALID_INPUT` | 400 | 보낸 값이 빠졌거나 형식이 틀림 |
| `HINT_LIMIT` | 400 | 힌트 3단계를 넘김, 또는 힌트 3단계 전에 풀이 요청 |
| `NO_RECORD` | 409 | 선생님이 아직 수업 기록을 쓰지 않음 |
| `AI_ERROR` | 502 | AI 호출 실패 |
| `SERVER_ERROR` | 500 | 그 밖의 서버 오류 |

화면은 `message`를 그대로 보여 주면 되도록, 오류 문구는 한국어 문장으로 씁니다.

### `lib/db` 함수 (건호)

화면은 아래 함수를 불러서 데이터를 읽고 씁니다. 함수 이름과 돌려주는 모양은 건호가 먼저 정해서 `lib/db`에 두고, 희찬은 그걸 불러 씁니다.

| 함수 | 화면 | 하는 일 |
| --- | --- | --- |
| `getMyProfile()` | 공통 | 내 역할·이름·연결 코드 |
| `getTeacherCalendar(from, to)` | T0 | 시간표로 계산한 내 반들의 수업 + 수업별 끝남·기록·현황 여부 (T0-03 버튼 상태용) |
| `getLessonRecord(classId, date)` | T1 | 그 날 수업 기록 읽기. 기록 전이면 빈 값 |
| `saveLessonRecord(classId, date, record)` | T1 | 수업 기록 저장. 처음이면 `lessons` 행을 만들고, 있으면 수정 |
| `getInsight(lessonId)` | T2 | 반 학습 현황 (학생 이름 포함) |
| `getMyClasses()` | T3 | 내 반 목록, 시간표, 초대 코드 |
| `getClassStudents(classId)` | T3 | 반 학생 목록 |
| `getConsentStatus(studentId)` | S1, P1 | 동의 여부와 잠금 상태 |
| `getStudentCalendar(from, to)` | S0 | 시간표로 계산한 내 수업 + 수업별 끝남·기록·계획·복습·회고 여부 |
| `getLessonForStudent(lessonId)` | S2, S3 | 날짜·주제·숙제 (뷰에서) |
| `getPlans(lessonId)`, `savePlans(lessonId, plans)` | S2 | 계획 읽기·저장 |
| `openReview(lessonId)` | S3 | S3에 들어올 때 부름. 복습이 없으면 만들고, 있으면 대화·문제 목록을 돌려줌 (이어하기) |
| `createProblem(sessionId, imageFile)` | S3 | 사진 올리고 문제 만들기 |
| `saveReflection(lessonId, reflection)` | S4 | 회고 저장 (한 번만) |
| `getChildren()`, `getWeeklyReports(studentId)` | P1, P2 | 자녀 목록, 주간 리포트 목록 |
| `getReflectionPoints(lessonId)` | S4 | 회고 선택지용 강조 포인트. 복습을 마친 뒤에만 돌려줌 |

## 9. AI 함수 규칙

문기는 `lib/ai`에 함수 7개를 만들고, 휘성의 서버 API가 그 함수를 부릅니다. AI 함수는 **받은 값만 가지고 답을 만들 뿐** DB를 읽거나 쓰지 않습니다. 데이터를 모아 넘기고 결과를 저장하는 일은 서버 API가 합니다.

| 함수 | 기능 ID | 받는 값 | 돌려주는 값 | 부르는 API |
| --- | --- | --- | --- | --- |
| `planQuestion` | AI-01 | `topic`, `homework`, `homework_due`, `today` | `question`, `options[]` | `/api/ai/plan` |
| `reviewReply` | AI-02 | `lesson{grade, topic, content, points}`, `history[]`, `message`(비어 있으면 첫 질문) | `reply` | `/api/ai/review` |
| `nextHint` | AI-03 | `lesson{grade, topic, points}`, `image`, `level`(1\~3), `previous_hints[]` | `hint` | `/api/ai/hint` |
| `fullSolution` | AI-04 | `lesson{grade, topic}`, `image` | `solution` | `/api/ai/solution` |
| `summarizeReview` | AI-05 | `topic`, `messages[]`, `problems[{hints_used, solution_viewed}]` | `summary`, `stuck_concepts[]` | `/api/review/end` |
| `analyzeClass` | AI-06 | `topic`, 학생별 `summary`·`stuck_concepts`·힌트·풀이 본 횟수·회고 | `stuck_concepts[3]`, `suggestion` | `/api/cron/daily` |
| `writeWeeklyReport` | AI-07 | 한 주 통계, 복습 요약, 회고 | `ai_summary` | `/api/cron/weekly` |

| 규칙 | 내용 |
| --- | --- |
| 파일 구성 | 함수는 `lib/ai/functions/`, 기능 명세 6장의 공통 규칙 프롬프트는 `lib/ai/rules.ts`, 모델 이름은 `lib/ai/config.ts` 한 곳에만 |
| 이름 금지 | 학생 이름을 받거나 보내지 않음. 기록이 필요하면 `pseudonym_id`만 씀 |
| 응답 형식 | AI가 JSON으로 답하게 하고, 위 표의 모양인지 검사한 뒤 돌려줌. 형식이 틀리면 한 번 다시 요청하고, 그래도 틀리면 오류 |
| 문제 사진 | 서버 API가 Storage에서 사진을 읽어 `image`로 넘김 |
| 가짜 응답 | 모델이 정해지기 전에도 개발할 수 있도록, 같은 모양의 가짜 답을 돌려주는 `lib/ai/mock.ts`를 먼저 만듦. 환경 변수 `AI_MOCK=true`이면 가짜 답 사용 |

## 10. 시간 규칙과 자동 실행

시각은 DB에 세계 표준시(UTC)로 저장하고, 화면에 보여 줄 때와 날짜를 계산할 때는 한국 시간(`Asia/Seoul`)을 씁니다. 날짜 계산은 각자 만들지 않고 `lib/utils/time.ts`의 함수만 씁니다.

| 규칙 | 내용 |
| --- | --- |
| 한 주의 시작 | 월요일. `week_start`는 그 주 월요일 날짜 |
| 달력의 수업 | 달력(T0·S0)의 수업은 `class_schedules`로 계산해서 보여 줌. 반을 만든 날부터 시작. `lessons` 행은 선생님이 T1에서 기록을 처음 저장할 때만 만들어짐 |
| 수업이 열리는 때 | 시간표상 끝나는 시각이 지나면 선생님은 기록할 수 있음. 학생은 기록이 저장된 수업만 들어가서 계획·복습·회고를 할 수 있음 |
| 기록 전 수업 | 끝났지만 선생님이 기록하기 전인 수업은 학생 S0에 "선생님이 아직 수업 기록을 쓰지 않았어요"로 표시하고 들어갈 수 없음 (AI가 참고할 기록이 없기 때문) |
| 학생 잠금 | 동의를 마치지 않은 학생(6장 consents 조건)이 S1 밖 화면에 들어가면 `proxy.ts`가 S1로 돌려보냄 |
| 학부모 잠금 | 자녀가 연결되지 않았거나 P1-02 동의 전인 학부모가 P2에 들어가면 `proxy.ts`가 P1로 돌려보냄 |

### 예약 작업

| 작업 | 주소 | 실행 | 하는 일 |
| --- | --- | --- | --- |
| 매일 작업 | `/api/cron/daily` | 매일 1회 | 내일 수업이 있는 반마다, 그 반의 기록된 수업 중 아직 분석이 없는 가장 최근 수업에 대해 AI-06을 실행하고 `class_insights`에 저장 |
| 주간 작업 | `/api/cron/weekly` | 매주 일요일 1회 | 반에 속한 모든 학생에 대해 이번 주(월\~일) 기록으로 AI-07을 실행하고 `weekly_reports`에 저장 |

실행 시각은 아직 정하지 않았습니다. 매일 작업과 주간 작업 모두 그날 마지막 수업이 끝난 뒤로 정해야 합니다. 그보다 일찍 돌면 그날 수업이 다음 날 분석에서 빠집니다. `vercel.json`에는 UTC로 적기 때문에, 예를 들어 한국 시간 23:30이면 UTC 14:30으로 적습니다. 같은 날 두 번 실행돼도 결과가 겹치지 않게, 이미 만든 분석·리포트는 덮어씁니다.

## 11. 환경 변수와 비밀키

비밀키는 코드에 직접 적지 않고 `.env.local` 파일에만 둡니다. 이 파일은 GitHub에 올라가지 않도록 뼈대에서 막아 둡니다.

| 이름 | 용도 | 쓰는 곳 | 비밀 여부 |
| --- | --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase 주소 | 화면·서버 | 공개돼도 됨 |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | 일반 접속 키 (RLS 적용) | 화면·서버 | 공개돼도 됨 |
| `SUPABASE_SERVICE_ROLE_KEY` | 관리자 키 (RLS 무시) | 서버 API만 | **비밀** |
| `AI_API_KEY` | AI API 키 | `lib/ai`만 | **비밀** |
| `AI_MOCK` | `true`이면 AI 대신 가짜 답 사용 | `lib/ai` | — |
| `CRON_SECRET` | 예약 작업 호출 확인용 | 예약 작업 API | **비밀** |

Supabase 화면에서는 일반 접속 키가 publishable key나 anon key라는 이름으로, 관리자 키가 secret key나 service\_role key라는 이름으로 보일 수 있습니다.

| 규칙 | 내용 |
| --- | --- |
| 이름 규칙 | `NEXT_PUBLIC_`으로 시작하는 변수만 화면에서 쓸 수 있음. 비밀키에는 절대 붙이지 않음 |
| 전달 | 휘성이 개인 메시지로 한 명씩 전달. 구글독스, 단체방 공지, GitHub 이슈에는 붙이지 않음 |
| 배포 | Vercel에는 휘성이 직접 넣음 |
| 실수했을 때 | 비밀키가 GitHub에 올라갔거나 공개됐으면 바로 휘성에게 알리고, 휘성이 키를 새로 발급 |

## 12. 협업 규칙

`main` 브랜치는 항상 실행되는 상태로 유지합니다. 작업은 기능 ID 단위로 작게 나눠서 올립니다.

**작업 순서**

1. 작업 전에 `main`을 최신으로 받음 (`git pull`)
2. 새 브랜치를 만듦 (5장 이름 규칙, 예: `hc/S3-05-hint-button`)
3. 자기 담당 폴더에서만 코딩
4. 내 컴퓨터에서 실행해 확인 (`npm run dev`)
5. PR을 올리고 다른 팀원 1명이 확인한 뒤 합침

| 항목 | 규칙 |
| --- | --- |
| `main` | 직접 올리지 않음. 반드시 PR로만 합침 |
| PR 내용 | 제목은 `[기능ID] 한 일`. 본문에 바뀐 점, 확인 방법, 화면 작업이면 캡처 1장 |
| PR 크기 | 기능 하나, 하루 안에 끝나는 크기. 하루가 끝나면 미완성이라도 올리고 제목에 `[작업중]` |
| 다른 사람 폴더 | 직접 고치지 않고, GitHub 이슈나 메시지로 담당자에게 요청 |
| 기다리지 않기 | 희찬은 `lib/db` 함수가 없으면 같은 모양의 가짜 데이터로 화면을 먼저 만듦. 휘성은 `AI_MOCK=true`로 서버 API를 먼저 만듦 |
| 가짜 데이터 | 건호가 `supabase/seed.sql`로 반 1개(화·목), 지난 2주 수업과 기록을 넣음. 테스트 계정 6개(선생님 1·학생 3·학부모 2)는 먼저 scripts/create-test-users.mjs로 만듦 |
| 막혔을 때 | 30분 넘게 막히면 팀에 공유. AI에게는 오류 메시지를 그대로 붙여 넣어 물어봄 |

**AI에게 작업을 시킬 때**

- 처음에 "`CLAUDE.md`의 규칙을 지켜줘"라고 말합니다.
- 기능 ID와 담당 폴더를 같이 알려줍니다. 예: "S3-05 단계별 힌트 버튼을 `app/student/lessons/[lessonId]/review/` 안에만 만들어줘"
- AI가 새 라이브러리 설치, 테이블 변경, 다른 폴더 수정을 하려고 하면 멈추고 팀에 먼저 물어봅니다.
