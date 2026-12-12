# 이음 아키텍처·통일 명세서

작성: 정휘성 · 2026-12-04 · 최종본. 팀 공유 문서(docx)와 같은 내용이며, 바꿀 때는 둘 다 고칩니다 (12장)

기준 문서: 이음 기능 명세서 (최종본, 2026.12.04)

## 0. 문서 안내

이 문서는 4명이 각자 바이브 코딩을 해도 코드가 하나로 맞물리도록 정한 공통 약속입니다. 기능은 기능 명세서를, 만드는 방법은 이 문서를 따릅니다. 두 문서가 다르면 기능 명세서가 기준이고, 이 문서를 고칩니다.

| 항목 | 내용 |
| --- | --- |
| 쓰는 법 | AI에게 코딩을 시킬 때 이 문서의 규칙을 따르게 합니다. 핵심 규칙은 저장소의 `CLAUDE.md`에 요약해 AI가 자동으로 읽고, 세부 내용은 `docs/architecture-spec.md`(이 문서)를 찾아 읽습니다 |
| 바꾸는 법 | 테이블, API 주소, 폴더 구조를 바꾸고 싶으면 코드보다 이 문서를 먼저 고치고 팀에 알립니다 |
| 만들지 않는 것 | 기능 명세서 9장에 적힌 기능은 만들지 않습니다. 화면에 버튼도 두지 않습니다 |
| 관리자 | 휘성 |

**담당 분야**

| 담당 | 분야 | 하는 일 |
| --- | --- | --- |
| 휘성 | 백엔드 | 서버 API(예약 작업 API 포함), Supabase 연결 설정, 공통 시간 함수, 배포(11장 배포 절차), 비밀키 관리, `CLAUDE.md` |
| 희찬 | 프론트엔드 | 화면 11종(T0\~T3, S0\~S4, P1\~P2)과 학생 기록 보기, 로그인·가입, 공통 화면 부품 |
| 문기 | AI·접근·예약 | 프롬프트와 AI 호출 함수(AI-01\~07), `proxy.ts`(로그인·역할·동의에 따른 화면 이동), 예약 작업 실행 설정(`supabase/cron.sql`) |
| 건호 | 데이터베이스 | 테이블, 접근 권한(RLS), DB 함수·트리거, 조회·저장 함수, 가짜 데이터 |

`proxy.ts`(Next.js 16에서 바뀐 `middleware.ts`의 새 이름)와 예약 작업 실행 설정은 휘성에서 문기로 옮겼습니다. 예약 작업은 Vercel Cron 대신 Supabase pg_cron으로 돌리기 때문에(3장·10장) `vercel.json`은 만들지 않고, 실행 간격은 문기가 `supabase/cron.sql`에 적습니다. 예약 작업이 부르는 서버 API(`/api/cron/*`)는 그대로 휘성이 만듭니다.

## 1. 전체 구조

이음은 하나의 Next.js 프로젝트입니다. 화면과 서버 API가 같이 들어 있고, 데이터는 Supabase에, AI는 Anthropic의 Claude API에 있습니다.

![이음 전체 구조](images/architecture.png)

이음 전체 구조 · 담당자별 색

색은 담당자입니다. ①②③은 2장의 요청 경로입니다. 서버 API만 관리자 키로 Supabase에 쓰고 `lib/ai`를 통해 AI를 부릅니다. 예약 작업(③)은 Supabase pg_cron이 10분마다(주간 리포트는 일요일 밤) 서버 API를 부르는 방식입니다.

## 2. 요청 경로 규칙

화면이 데이터를 다루는 길은 3가지뿐입니다. 단순한 조회·저장은 DB로 직접 가고, AI·비밀키·권한 검사가 필요한 일은 반드시 서버 API를 거칩니다.

| 경로 | 언제 | 예시 | 만드는 사람 |
| --- | --- | --- | --- |
| ① 화면 → `lib/db` 함수 → Supabase | 자기 데이터를 읽고 쓰는 일. 권한과 마감은 RLS(7장)가 막음 | 달력 조회(T0·S0), 수업 기록 작성(T1), 계획 저장(S2-03), 문제 사진 업로드(S3-04), 회고(S4), 선생님 코멘트(T2-05), 현황·리포트·기록 보기 조회(T2·P2·기록 보기) | 건호(함수), 희찬(호출) |
| ② 화면 → 서버 API → Supabase·AI | AI 호출, 코드로 다른 사람 데이터 찾기, 여러 테이블을 한꺼번에 바꾸기 | 반 만들기(T3-01), 초대 코드 확인, 학부모 연결, 동의, AI 계획 질문·대화·힌트·풀이, 복습 끝내기 | 휘성(API), 문기(AI 함수) |
| ③ 예약 작업 → 서버 API | Supabase pg_cron이 정해진 간격으로 부름 | 반 현황 만들기(10분마다 확인), 학부모 주간 리포트(일요일 21:00부터) | 휘성(API), 문기(실행 설정) |

**지켜야 할 것**

- 화면 파일에서 Supabase를 직접 부르지 않습니다. 항상 `lib/db` 함수나 `/api` 주소를 통해서만 데이터를 다룹니다.
  - 예외: 로그인·가입·로그아웃(`supabase.auth.signUp`·`signInWithPassword`·`signOut`)은 테이블 작업이 아니라 Supabase 로그인 기능이므로, 화면(`app/(auth)`, `components/RoleHeader.tsx`)에서 `lib/supabase/client.ts`로 직접 부릅니다(가입 처리는 6장). 테이블 데이터는 이때도 `lib/db` 함수나 `/api`로만 다룹니다.
- 화면에서 AI API를 직접 부르지 않습니다. AI는 서버 API를 거쳐야만 호출합니다.
- 어느 길인지 헷갈리면 8장 API 목록에 있으면 ②, 없으면 ①입니다.
- `proxy.ts`는 화면 이동만 정합니다. 데이터 권한은 RLS와 서버 API가 따로 다시 검사합니다.

## 3. 기술 스택

아래 도구만 씁니다. 버전은 뼈대를 만들 때의 안정 버전으로 고정하고, `package.json`에 적힌 버전이 기준입니다.

| 구분 | 사용 | 설명 |
| --- | --- | --- |
| 언어 | TypeScript | 자료형을 검사해 실수를 미리 잡음 |
| 화면·서버 | Next.js 16 (App Router) | 화면과 서버 API를 한 프로젝트에서 만듦. Next.js 16에서는 `middleware.ts`의 이름이 `proxy.ts`로 바뀜 |
| 디자인 | Tailwind CSS | 클래스 이름만으로 스타일을 줌. 별도 CSS 파일은 만들지 않음 |
| DB·로그인·파일 | Supabase (PostgreSQL, Auth, Storage) | 테이블, 로그인, 문제 사진 보관 |
| 예약 실행 | Supabase pg_cron + pg_net | 정해진 간격으로 서버 API를 부름 (10장). 무료이고 분 단위로 정확함 |
| 배포 | Vercel | GitHub에 올리면 자동 배포 |
| AI | Anthropic Claude (`@anthropic-ai/sdk`) | 기능별 세부 모델(버전)은 `lib/ai/config.ts` 한 곳에만 적음 |
| 패키지 관리 | npm | 설치 명령은 `npm install` 하나로 통일 |
| 코드 저장 | GitHub | 저장소 1개, main 브랜치가 배포 기준 |

쓰지 않는 것: Pages Router, 별도 백엔드 서버(Express 등), 다른 DB, 다른 스타일 도구, 상태 관리 라이브러리(Redux 등), Vercel Cron(`vercel.json`의 crons). Vercel Cron은 무료 요금제에서 하루 1번만, 최대 59분 늦게 돌아서 기능 명세서의 시각 규칙을 지킬 수 없습니다. AI가 이런 것을 설치하자고 하면 거절하고, 새 라이브러리가 필요하면 팀에 먼저 공유합니다.

## 4. 폴더 구조와 담당

각자 자기 담당 폴더만 수정합니다. 화면 코드(T0\~T3, S0\~S4, P1\~P2)가 폴더 이름에 그대로 대응합니다.

```text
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
│  │  ├─ lessons/[lessonId]/reflect/     S4 회고
│  │  └─ lessons/[lessonId]/history/     기록 보기 (읽기 전용)
│  ├─ parent/                            학부모 화면                  희찬
│  │  ├─ page.tsx                        P2 주간 리포트
│  │  └─ consent/                        P1 자녀 연결·동의
│  └─ api/                               서버 API (8장)              휘성
├─ components/                           화면 공통 부품               희찬
├─ lib/
│  ├─ api/                               서버 API 공통 도구 (응답·권한 확인)  휘성
│  ├─ db/                                조회·저장 함수 (8장)         건호
│  ├─ ai/                                AI 함수·프롬프트 (9장)       문기
│  ├─ supabase/                          Supabase 연결 설정            휘성
│  └─ utils/                             날짜·시간 등 공통 함수       휘성
├─ types/                                공통 타입 (DB 타입 포함)       건호
├─ supabase/
│  ├─ migrations/                        테이블·RLS·DB 함수 SQL        건호
│  ├─ seed.sql                           가짜 데이터                   건호
│  └─ cron.sql                           예약 작업 등록 (10장)          문기
├─ scripts/                              테스트 계정·반 만들기 (12장)      건호
├─ docs/                                 명세서 원본 (기능·통일 명세서)     휘성
├─ proxy.ts                              로그인·역할·동의 확인 (middleware) 문기
├─ CLAUDE.md                             AI가 읽는 공통 규칙            휘성
└─ .env.local                            비밀키 (GitHub에 올리지 않음)
```

| 규칙 | 내용 |
| --- | --- |
| 담당 폴더 | 위 트리의 오른쪽 이름이 그 폴더의 담당자. 다른 사람 폴더는 읽기만 함 |
| 공통 파일 | `types/`, `lib/supabase/`, `lib/utils/time.ts`, `proxy.ts`, `supabase/cron.sql`, `CLAUDE.md`, `package.json`을 바꾸는 PR은 관리자(휘성)가 확인한 뒤 합침. `proxy.ts`와 `supabase/cron.sql`의 담당은 문기 |
| 화면 부품 | 한 화면에서만 쓰는 부품은 그 화면 폴더 안에, 두 화면 이상에서 쓰면 `components/`에 둠 |

### 폴더별 역할

크게 화면과 서버(`app/`), 화면 부품(`components/`), 기능 모음(`lib/`), DB 설정(`supabase/`), 프로젝트 설정 파일로 나뉩니다.

`app/` — 화면과 서버 API. `app/` 안의 폴더 이름이 그대로 웹 주소가 됩니다. 예: `app/teacher/classes/` → 사이트주소/teacher/classes

| 폴더 | 역할 | 담당 |
| --- | --- | --- |
| `(auth)/login, signup` | 로그인·가입 화면. 괄호 친 폴더는 주소에 나타나지 않고 묶음 용도로만 씀 (주소는 /login, /signup). 학생 가입에만 반 초대 코드 입력이 있고(6장 가입 처리), 학부모는 가입 뒤 P1에서 연결 코드를 넣음 | 희찬 |
| `teacher/page.tsx` | T0 선생님 홈. `page.tsx`는 그 주소에 들어갔을 때 보이는 화면 파일 | 희찬 |
| `teacher/record/[classId]/[date]/` | T1 수업 기록. 대괄호는 "바뀌는 값"이라 /teacher/record/반ID/2026-12-08처럼 열림 | 희찬 |
| `teacher/lessons/[lessonId]/insight/` | T2 반 학습 현황. T2-03에서 학생을 누르면 같은 화면 안의 팝업으로 계획·회고 내용을 보여 줌 | 희찬 |
| `teacher/classes/` | T3 반 관리 | 희찬 |
| `student/page.tsx` | S0 학생 홈 (수업별 진행 상태 표시) | 희찬 |
| `student/onboarding/` | S1 첫 실행·동의·동의 대기 | 희찬 |
| `student/lessons/[lessonId]/plan, review, reflect` | S2 계획, S3 복습, S4 회고 | 희찬 |
| `student/lessons/[lessonId]/history/` | 기록 보기: 계획·복습 대화·회고를 읽기 전용으로 보여 줌. S4-05 '복습 대화 보기'도 같은 부품(`components/ReviewHistory.tsx`)을 팝업으로 씀 | 희찬 |
| `parent/page.tsx` | P2 학부모 홈 (주간 리포트) | 희찬 |
| `parent/consent/` | P1 자녀 연결·동의 | 희찬 |
| `api/` | 서버 API (8장). 화면이 아니라 서버에서만 돌아가는 코드라 비밀키를 쓸 수 있음 | 휘성 |

**그 밖의 폴더와 파일**

| 폴더·파일 | 역할 | 담당 |
| --- | --- | --- |
| `components/` | 여러 화면에서 같이 쓰는 부품(버튼, 달력, 카드). 예: T0과 S0이 같은 달력을 쓰면 `components/LessonCalendar.tsx` 하나를 만들어 둘 다 불러 씀 | 희찬 |
| `lib/api/` | 서버 API가 같이 쓰는 도구: 응답 형식(`response.ts`), 로그인·역할 확인(`auth.ts`), 학생 쓰기 조건 확인(`student.ts`의 `requireStudentCanWrite`), 예약 작업 확인(`cron.ts`) | 휘성 |
| `lib/db/` | DB에서 읽고 저장하는 함수 모음. 화면은 DB를 직접 건드리지 않고 이 함수만 부름 (예: `savePlans()`) | 건호 |
| `lib/ai/` | AI에게 질문하고 답을 받는 함수와 프롬프트. 서버 API만 이걸 부름 (예: `nextHint()`) | 문기 |
| `lib/supabase/` | Supabase에 접속하는 설정 코드. 한 번 만들면 다른 사람은 가져다 쓰기만 함 | 휘성 |
| `lib/utils/` | 여러 곳에서 쓰는 작은 도구 함수. 특히 한국 시간과 마감 시각 계산(`time.ts`, 10장) | 휘성 |
| `types/` | 데이터의 모양(예: 수업 기록에는 주제·내용·숙제가 있음)을 정의. 4명이 같은 모양을 쓰므로 이름이 어긋나면 TypeScript가 미리 잡아 줌. DB 테이블에서 자동으로 만들 수 있음 | 건호 |
| `supabase/migrations/` | 테이블·RLS·값 제약·DB 함수·트리거를 만드는 SQL 파일. DB의 설계도라 실행하면 누구 컴퓨터에서든 같은 DB가 만들어짐 | 건호 |
| `supabase/seed.sql` | 개발용 가짜 데이터를 넣는 파일 (12장) | 건호 |
| `scripts/` | 테스트 계정 6개와 테스트 반을 만드는 스크립트 (`create-test-users.mjs`, 12장) | 건호 |
| `docs/` | 기능 명세서·통일 명세서 원본(마크다운)과 그림. 팀 공유 문서(docx)와 같은 내용 (12장 명세서 규칙) | 휘성 |
| `supabase/cron.sql` | pg_cron에 예약 작업을 등록하는 SQL. 실행 간격과 부를 API 주소를 적음. 비밀값은 넣지 않고 Supabase Vault에서 읽음 (10장) | 문기 |
| `proxy.ts` | 모든 페이지에 들어가기 전에 먼저 실행되는 문지기. 로그인, 역할, 동의·연결 상태를 확인하고 10장 이동 규칙에 맞는 화면으로 보냄 | 문기 |
| `CLAUDE.md` | AI가 코딩을 시작할 때 자동으로 읽는 규칙 파일. 이 명세서의 핵심이 들어감 | 휘성 |
| `.env.local` | 비밀키를 넣는 파일. 각자 컴퓨터에만 있고 GitHub에는 올라가지 않음 (11장) | 각자 |

**한 기능이 여러 폴더를 거치는 예 — 학생이 힌트 버튼을 누를 때**

1. `app/student/lessons/[lessonId]/review/`의 버튼이 `/api/ai/hint`를 부름 (희찬)
2. `app/api/ai/hint`가 잠금(동의·회고 마감)을 확인하고, 문제 사진과 수업 기록 전체, 그 문제에 앞서 준 힌트를 모음 (휘성)
3. `lib/ai`의 `nextHint()`가 AI에게 힌트를 받아 옴 (문기)
4. 서버 API가 힌트와 `hints_used`를 DB에 저장하고 화면에 돌려줌 (휘성, 테이블은 건호)
5. 화면에 힌트가 'AI' 표시와 함께 나타남 (희찬)

### 화면 공통 규칙

여러 화면에 똑같이 나오는 표시는 아래처럼 통일합니다. 기능 명세서에 있는 문구는 글자 하나까지 같게 쓰고, 기능 명세서에 없는 문구는 아래 표의 것을 씁니다.

| 대상 | 규칙 | 쓰는 곳 |
| --- | --- | --- |
| AI 표시 (COM-06) | `components/AiBadge.tsx` 하나로 표시. 'AI'와 'AI·참고용' 두 가지 | 'AI': S2 선택지, S3 대화·힌트·풀이 / 'AI·참고용': T2-02, T2-04, P2-01 AI 요약 |
| 값이 없을 때 | 계산할 기록이 없는 지표는 0이 아니라 '–'로 표시 | T2-01, T2-03, P2-01 |
| 빈 상태 문구 | '아직 학생 기록이 없어요' / '반 현황은 {M월 D일 HH:mm}에 만들어져요'(insight_at 전이라 반 현황이 아직 없을 때) / '많이 막힌 개념이 없어요'(활동한 학생은 있는데 막힌 개념이 0개일 때) / '이번 주 기록이 없어요' / '첫 리포트는 이번 주 일요일 21:00에 만들어져요' / '선생님이 아직 수업 기록을 쓰지 않았어요' | T2 / T2 / T2-02 / P2 / P2 / S0 |
| 시각 표시 | 모든 날짜·시각은 한국 시간으로 표시. 변환은 `lib/utils/time.ts`만 씀 | 모든 화면 |

## 5. 이름 규칙

코드의 이름은 영어, 화면에 보이는 문구와 커밋 메시지는 한국어입니다. DB에서 온 데이터는 컬럼 이름(snake_case)을 바꾸지 않고 그대로 씁니다.

| 대상 | 규칙 | 예시 |
| --- | --- | --- |
| 폴더·페이지 주소 | 소문자, 단어 사이 - | lessons, weekly-report |
| 화면 부품(컴포넌트) | 대문자로 시작, 단어마다 대문자 | HintButton.tsx, LessonCalendar.tsx |
| 함수·변수 | 소문자로 시작, 함수는 동사로 시작 | getLessonRecord, savePlans, hintsUsed |
| 타입 | 대문자로 시작 | Lesson, WeeklyReport |
| DB 테이블 | 소문자, 단어 사이 _, 복수형 | weekly_reports, class_members |
| DB 컬럼 | 소문자, 단어 사이 _ | starts_at, hints_used |
| DB 함수 | 소문자, 단어 사이 _, 동사로 시작 | get_lesson_overview, lesson_times |
| API 주소 | /api/ + 소문자, 단어 사이 - | /api/classes/check, /api/parent-links |
| API로 주고받는 값 | DB 컬럼과 같은 방식 | { "invite_code": "A1B2C3" } |
| 브랜치 | 이름이니셜/기능ID-짧은설명 | hc/S3-05-hint-button |
| 커밋·PR 제목 | [기능ID] 한 일 | [S3-05] 힌트 버튼 추가 |

브랜치 이니셜: 휘성 hs, 희찬 hc, 문기 mg, 건호 gh

## 6. DB 테이블

테이블은 15개입니다. 모든 테이블은 id(uuid, 자동 생성)와 created_at(만든 시각, 자동 입력)을 가지며, 아래 표에서는 이 둘을 생략했습니다. 테이블을 바꾸는 일은 건호만 합니다.

| 묶음 | 테이블 | 담는 것 | 만드는 기능 |
| --- | --- | --- | --- |
| 사람·소속 | profiles | 사용자 1명 (역할, 이름) | COM-01 |
| 사람·소속 | classes | 반 | T3-01 |
| 사람·소속 | class_schedules | 반의 반복 수업 시간 | T3-01 |
| 사람·소속 | class_members | 반에 들어온 학생 | COM-04 |
| 사람·소속 | parent_links | 학부모와 자녀 연결 (1:1) | COM-05, P1-01 |
| 사람·소속 | consents | 동의 기록 | S1-01·02, P1-02·03 |
| 수업·학습 | lessons | 기록된 수업 1회 | T1 (첫 저장 때 생성) |
| 수업·학습 | plans | 날짜별 할 일 | S2-03 |
| 수업·학습 | review_sessions | 수업 1회에 대한 복습 1번 | S3, AI-05 |
| 수업·학습 | review_messages | 복습 대화 한 줄씩 | S3-02\~06·09 |
| 수업·학습 | problems | 막힌 문제와 힌트·풀이 기록 | S3-04\~06 |
| 수업·학습 | reflections | 회고 | S4 |
| 분석·리포트 | teacher_comments | 학생별·수업별 선생님 코멘트 | T2-05 |
| 분석·리포트 | class_insights | 수업 1회에 대한 AI 반 분석 | AI-06 |
| 분석·리포트 | weekly_reports | 학생 1명의 주간 리포트 | AI-07 |

연결 구조: 선생님 → 반 → 수업(lessons) → 학생별 계획·복습·회고. 학생은 class_members로 반에, 학부모는 parent_links로 학생에 연결됩니다. 과목(수학)과 학년(고2)은 고정이라 DB에 저장하지 않습니다.

### 사람·소속

profiles — 로그인한 사용자 1명. id는 Supabase 로그인 계정의 id와 같음

| 컬럼 | 타입 | 설명 |
| --- | --- | --- |
| role | text | teacher / student / parent |
| name | text | 이름 |
| link_code | text, 중복 불가 | 학생만. 학부모 연결 코드 (영문 대문자+숫자 6자리, 가입 시 자동 생성) |
| pseudonym_id | uuid, 중복 불가 | AI에 넘길 때 쓰는 가명 ID (자동 생성) |

가입하면 DB 트리거가 profiles 행을 자동으로 만듭니다. role과 name은 가입 화면에서 넣은 값을 쓰고, 학생이면 link_code도 이때 만듭니다. 화면이나 API가 profiles에 직접 행을 넣지 않습니다.

**가입 처리 (COM-01·04)**: 학생 가입 화면은 먼저 `GET /api/classes/check`로 초대 코드를 확인하고, 계정을 만들 때 role, name, invite_code를 가입 정보(metadata)로 함께 보냅니다. 같은 DB 트리거가 profiles와 class_members 행을 한 번에 만들고, 초대 코드가 없으면 오류를 내서 계정 만들기 자체를 취소합니다. 그래서 반이 없는 학생 계정은 생기지 않고, 반 참여용 API는 따로 두지 않습니다.

classes — 반

| 컬럼 | 타입 | 설명 |
| --- | --- | --- |
| teacher_id | uuid → profiles | 반을 만든 선생님 |
| name | text | 반 이름 (예: 고2 수학A) |
| invite_code | text, 중복 불가 | 반 초대 코드 (영문 대문자+숫자 6자리, 만료 없음) |

class_schedules — 반의 반복 수업. 화·목 반이면 2줄. 만든 뒤에는 바꾸거나 지울 수 없음(기능 명세 9장)

| 컬럼 | 타입 | 설명 |
| --- | --- | --- |
| class_id | uuid → classes |  |
| weekday | smallint | 0=일, 1=월 … 6=토 |
| start_time | time | 시작 시각 (한국 시간) |
| end_time | time | 끝나는 시각 (한국 시간) |

class_members — 반에 들어온 학생. created_at이 반에 들어온 시각이고, 학생이 볼 수 있는 수업과 T2 대상 학생을 정하는 기준(10장)

| 컬럼 | 타입 | 설명 |
| --- | --- | --- |
| class_id | uuid → classes |  |
| student_id | uuid → profiles, 중복 불가 | 학생 1명은 반 1개에만 |

parent_links — 학부모와 자녀 연결. 학부모 1명–학생 1명

| 컬럼 | 타입 | 설명 |
| --- | --- | --- |
| parent_id | uuid → profiles, 중복 불가 | 학부모 1명은 자녀 1명만 |
| student_id | uuid → profiles, 중복 불가 | 학생 1명은 학부모 1명만. 그래서 한 번 쓴 연결 코드는 다시 쓸 수 없음 |

consents — 동의 기록

| 컬럼 | 타입 | 설명 |
| --- | --- | --- |
| user_id | uuid → profiles | 동의한 사람 (학생 또는 학부모) |
| student_id | uuid → profiles | 대상 학생 |
| type | text | ai_notice, service, parent_report (S1) / guardian, overseas_transfer (P1-02) / ai_improvement (P1-03) |
| agreed | boolean | 동의 여부. ai_improvement만 거부(false)가 가능 |

학생의 앱 잠금 해제 조건: ① 학생 본인의 ai_notice·service·parent_report가 모두 agreed = true (S1-01·02), ② 학부모의 guardian·overseas_transfer가 모두 agreed = true (P1-02). ①만 끝난 학생은 S1-03 동의 대기 화면에 머무릅니다. 학부모 동의 시각은 guardian 행의 created_at입니다. 이 조건은 DB 함수 `is_student_unlocked(student_id)` 하나로만 계산하고, middleware·RLS·서버 API가 모두 이 함수를 씁니다.

### 수업·학습

lessons — 수업 1회. 선생님이 T1에서 기록을 처음 저장할 때 행이 만들어짐. 기록 전 수업은 테이블에 없고, 달력에는 시간표로 계산해서 보여 줌(10장)

| 컬럼 | 타입 | 설명 |
| --- | --- | --- |
| class_id | uuid → classes |  |
| lesson_date | date | 수업 날짜. (class_id, lesson_date) 중복 불가 |
| starts_at | timestamptz | 수업 시작 시각 (시간표에서 계산) |
| ends_at | timestamptz | 수업 끝 시각 (시간표에서 계산) |
| topic | text | 수업 주제 (학생에게 보임) |
| content | text | 수업 내용 (학생에게 안 보임). 빈 값 가능 |
| points | text[] | 강조 포인트 (학생에게는 회고 화면에서만 보임) |
| homework | text | 숙제 범위. '숙제 없음'이면 빈 값 |
| homework_due | date | 숙제 마감일 = 다음 수업 날. DB가 자동으로 넣음. 숙제 없음이면 빈 값 |
| reflect_deadline | timestamptz | 회고 마감 시각. DB가 자동으로 넣음 (10장) |
| insight_at | timestamptz | 반 현황 생성 시각. DB가 자동으로 넣음 (10장) |
| updated_at | timestamptz | 마지막으로 수정한 시각 |

starts_at, ends_at, homework_due, reflect_deadline, insight_at은 저장할 때 DB 트리거가 `lesson_times()` 함수(아래 DB 함수)로 계산해 넣습니다. 화면과 API는 이 다섯 값을 보내지 않고, 보내도 트리거가 덮어씁니다. 시간표는 바꿀 수 없으므로 homework_due를 뺀 네 값은 처음 계산한 값에서 바뀌지 않습니다. 트리거는 lesson_date가 그 반의 수업 요일이 아니거나, 반을 만든 날보다 앞서거나, 아직 ends_at이 지나지 않았으면 저장을 거부합니다.

학생은 lessons를 직접 읽지 못하고, content·points를 뺀 뷰 lessons_for_students만 읽습니다. 이 뷰는 학생이 반에 들어온 날(한국 시간, 당일 포함) 이후의 수업만 보여 줍니다. 강조 포인트는 회고(S4) 선택지로만 쓰므로, 복습을 끝낸(review_sessions.ended_at이 있는) 학생에게만 DB 함수 `get_reflection_points(lesson_id)`로 돌려줍니다.

plans — 학생의 날짜별 할 일. S2-03에서 한 번에 저장(=계획 확정)하고 이후 고칠 수 없음. '숙제 없음' 수업에는 행이 없음

| 컬럼 | 타입 | 설명 |
| --- | --- | --- |
| student_id | uuid → profiles |  |
| lesson_id | uuid → lessons | 어느 수업의 계획인지 |
| plan_date | date | 할 날짜 (계획 기간 안, 10장) |
| task | text | 할 일 (예: p.42\~43 풀기) |

review_sessions — 수업 1회에 대한 복습. 학생·수업마다 1개

| 컬럼 | 타입 | 설명 |
| --- | --- | --- |
| student_id | uuid → profiles |  |
| lesson_id | uuid → lessons | (student_id, lesson_id) 중복 불가 |
| summary | text | AI-05가 쓴 한 줄 요약 |
| stuck_concepts | text[] | AI-05가 뽑은 막힌 개념 |
| ended_at | timestamptz | '복습 끝내기'를 누른 시각. 끝내지 않아 예약 작업이 대신 요약한 복습은 빈 값으로 남음(복습 참여로 세지 않고, 주간 리포트에도 넣지 않음) |

review_messages — 복습 대화 한 줄

| 컬럼 | 타입 | 설명 |
| --- | --- | --- |
| session_id | uuid → review_sessions |  |
| sender | text | student / ai |
| kind | text | chat(정리 대화·자유 질문) / hint / solution |
| problem_id | uuid → problems | 힌트·풀이일 때만 |
| content | text | 내용 |

problems — 막힌 문제

| 컬럼 | 타입 | 설명 |
| --- | --- | --- |
| session_id | uuid → review_sessions |  |
| image_path | text | Storage problem-images 버킷 안의 경로: 학생 id/문제 id.jpg 또는 .png |
| hints_used | smallint | 본 힌트 단계 0\~3 (문제마다 따로) |
| solution_viewed | boolean | 풀이를 봤는지 |

reflections — 회고. 학생·수업마다 1개

| 컬럼 | 타입 | 설명 |
| --- | --- | --- |
| student_id | uuid → profiles |  |
| lesson_id | uuid → lessons | (student_id, lesson_id) 중복 불가 |
| execution | text | done(다 함) / half(절반) / none(못 함). '숙제 없음' 수업이면 빈 값 |
| confused_points | text[] | 고른 강조 포인트 태그. 빈 배열이면 '없음'을 고른 것 |
| confused_note | text | 헷갈린 곳 짧은 글. 빈 값 가능 |
| understanding | smallint | 이해도 1\~5 |

### 분석·리포트

teacher_comments — 선생님 코멘트(T2-05). 학생·수업마다 1개, 고칠 수 있음

| 컬럼 | 타입 | 설명 |
| --- | --- | --- |
| lesson_id | uuid → lessons |  |
| student_id | uuid → profiles | (lesson_id, student_id) 중복 불가 |
| teacher_id | uuid → profiles | 쓴 선생님 |
| comment | text | 코멘트 원문. AI에 보내지 않음 |
| updated_at | timestamptz | 마지막 저장 시각. 어느 주 리포트에 들어갈지 정하는 기준(10장) |

class_insights — 수업 1회에 대한 AI 반 분석(T2-02·04). 행이 있으면 T0의 '반 학습 현황' 버튼이 켜짐. T2-01·T2-03의 숫자는 저장하지 않고 화면을 열 때 DB 함수 `get_lesson_overview`로 계산

| 컬럼 | 타입 | 설명 |
| --- | --- | --- |
| lesson_id | uuid → lessons, 중복 불가 | 분석한 수업 |
| has_activity | boolean | 대상 학생 중 그 수업에 활동한 학생이 있었는지. 활동 = plans 행, 학생 메시지가 1개 이상인 복습, reflections 행 중 하나라도 있음. false면 AI를 부르지 않았고 T2에 '아직 학생 기록이 없어요'를 표시 |
| stuck_concepts | text[] | 많이 막힌 개념 상위 3개 이하. 활동이 없으면 빈 배열 |
| suggestion | text | 다음 수업 제안. 활동이 없으면 빈 값 |

weekly_reports — 학부모 주간 리포트(P2). 만든 뒤에는 바뀌지 않음

| 컬럼 | 타입 | 설명 |
| --- | --- | --- |
| student_id | uuid → profiles |  |
| week_start | date | 리포트 기간이 끝나는 일요일이 속한 주의 월요일. (student_id, week_start) 중복 불가 |
| period_start | timestamptz | 리포트 기간 시작 (지난주 일요일 21:00) |
| period_end | timestamptz | 리포트 기간 끝 (이번 주 일요일 21:00) |
| has_activity | boolean | 기간 안에 저장된 계획, 끝낸 복습, 회고가 하나라도 있었는지. false면 AI를 부르지 않았고 P2에 '이번 주 기록이 없어요'를 표시 |
| plan_rate | smallint | 계획 실행률(%). 계산할 회고가 없으면 빈 값('–') |
| review_count | smallint | 복습 횟수 |
| avg_understanding | numeric | 평균 이해도. 계산할 회고가 없으면 빈 값('–') |
| ai_summary | text | AI-07이 쓴 3\~5문장. 활동이 없으면 빈 값 |
| comments | jsonb | 선생님 코멘트 복사본 [{ lesson_date, comment }]. 리포트를 만들 때 복사해서, 나중에 코멘트를 고쳐도 이 리포트는 그대로 |

### 값 제약

화면에서 DB로 바로 저장하는 데이터는 서버가 값을 검사하지 않으므로, 잘못된 값은 DB가 직접 막습니다. 리포트의 재료가 되는 값이라 빠짐없이 걸어야 합니다.

| 테이블 | 제약 |
| --- | --- |
| reflections | execution은 done/half/none만이고, 저장하는 순간 그 수업이 '숙제 없음'일 때만 빈 값 (숙제 있는 수업은 필수). confused_points는 그 수업의 points 안에서만. understanding은 1\~5만, confused_note는 100자 이하, (student_id, lesson_id) 중복 불가, 저장 후 수정·삭제 불가 |
| plans | task 필수, plan_date는 계획 기간 안(10장), 저장 후 수정·삭제 불가 |
| lessons | topic 필수·40자 이하, content는 300자 이하(빈 값 가능), points 1\~3개·각 20자 이하, (class_id, lesson_date) 중복 불가 |
| problems | hints_used는 0\~3 |
| class_schedules | weekday는 0\~6, end_time은 start_time보다 늦어야 함, (class_id, weekday) 중복 불가 (한 반은 하루에 수업 1번) |
| classes | invite_code는 영문 대문자+숫자 6자리 |
| profiles | role은 teacher/student/parent만, link_code는 영문 대문자+숫자 6자리 |
| parent_links | parent_id와 student_id 각각 중복 불가 (1:1) |
| review_messages | sender는 student/ai, kind는 chat/hint/solution만 |
| consents | type은 6가지 중 하나만, (user_id, student_id, type) 중복 불가 |
| teacher_comments | comment는 1\~300자, (lesson_id, student_id) 중복 불가 |
| Storage problem-images | jpg·png만, 파일 하나 10MB 이하 |
| 서버만 쓰는 값 | 학생이 review_sessions를 추가할 때 summary·stuck_concepts·ended_at은 빈 값, problems를 추가할 때 hints_used = 0·solution_viewed = false로 트리거가 강제. 학생은 이 두 테이블을 수정할 수 없고, 이 값들은 서버 API만 바꿈 |
| 시각 값 | created_at과 updated_at은 DB가 저장 순간의 시각으로 채움. 화면이 보낸 값은 트리거가 덮어씀 (리포트 기간 판단에 쓰기 때문) |

같은 선생님의 다른 반과 수업 시간이 겹치는지는 여러 행을 비교해야 하므로 DB 제약이 아니라 `POST /api/classes`가 검사합니다. 같은 요일에서 [시작, 끝) 구간이 겹치면 겹침이고, 한 반의 끝나는 시각과 다른 반의 시작 시각이 같은 것은 겹침이 아닙니다. 반 이름 길이(1\~20자)와 시간표 개수(1\~7개)도 이 API가 검사합니다.

### DB 함수 (건호)

여러 테이블을 묶어 계산하거나, RLS만으로는 열 수 없는 데이터를 정해진 사람에게만 돌려줄 때 DB 함수를 씁니다. 함수 안에서 부른 사람의 권한을 직접 확인합니다.

| 함수 | 하는 일 | 쓰는 곳 |
| --- | --- | --- |
| `lesson_times(class_id, lesson_date)` | 수업 시작·끝 시각, 다음 수업 날, 숙제 마감일, 회고 마감 시각, 반 현황 생성 시각 계산 (10장 규칙). `lib/utils/time.ts`의 `getLessonTimes()`와 결과가 같아야 함 | lessons 트리거, 예약 작업 |
| `get_my_access()` | 내 역할, 학생 잠금 해제 여부, 학부모 연결·동의 여부를 한 번에 | `proxy.ts` |
| `is_student_unlocked(student_id)` | 학생 본인 동의와 학부모 동의가 모두 끝났는지 (위 잠금 해제 조건) | proxy.ts(get_my_access 안에서), RLS, 서버 API |
| `student_can_write(lesson_id, step)` | 학생이 그 수업에 쓸 수 있는지와 안 되는 이유. step은 plan/review/reflect. 공통 조건: 잠금 해제, 소속 반 수업, 반에 들어온 날 이후 수업, ends_at 지남, reflect_deadline 전. plan: 숙제 있음·계획 없음. review: 계획 있음 또는 숙제 없음, 복습을 아직 안 끝냄. reflect: 복습을 끝냄, 회고 없음 | RLS, 서버 API |
| `get_reflection_points(lesson_id)` | 회고 선택지용 강조 포인트. 그 수업 복습을 끝낸 학생 본인에게만 | S4-02 |
| `get_lesson_overview(lesson_id)` | T2-01 수업 요약과 T2-03 학생별 현황(대상 학생만, 이름 포함). 그 반 선생님에게만 | T2 |
| `get_student_lesson_detail(lesson_id, student_id)` | 그 학생의 계획(날짜별 할 일)과 회고 내용. 그 반 선생님에게만. 대화 원문은 주지 않음 | T2-03 팝업 |
| `is_target_student(lesson_id, student_id)` | 그 학생이 그 수업의 대상 학생인지 (10장) | 위 함수들, 예약 작업 |

## 7. 데이터 접근 권한 (RLS)

RLS는 "누가 어떤 행을 읽고 쓸 수 있는지"를 DB가 직접 검사하는 규칙입니다. 화면에서 바로 DB를 쓰는 ① 경로는 이 규칙 덕분에 안전합니다. 모든 테이블에 RLS를 켜고, 아래에 없는 접근은 모두 막습니다.

| 테이블 | 선생님 | 학생 | 학부모 |
| --- | --- | --- | --- |
| profiles | 자기 + 자기 반 학생 읽기 | 자기 읽기 | 자기 + 자녀 읽기 |
| classes, class_schedules | 자기 반 읽기 | 소속 반 읽기 | — |
| class_members | 자기 반 읽기 | 자기 행 읽기 | — |
| parent_links | — | 자기 행 읽기 | 자기 행 읽기 |
| consents | — | 자기가 한 동의 + 자기에 대한 학부모 동의 읽기 (student_id = 나) | 자기가 한 동의 + 자녀 것 읽기 |
| lessons | 자기 반 읽기·추가·수정 (수업이 끝난 뒤) | — (뷰로만) | — |
| lessons_for_students (뷰) | — | 소속 반, 들어온 날 이후 수업 읽기 | — |
| plans | — (DB 함수로만) | 자기 것 읽기·추가 (수정·삭제 불가) | — |
| review_sessions | — | 자기 것 읽기·추가 | — |
| review_messages | — | 자기 것 읽기 | — |
| problems | — | 자기 것 읽기·추가 | — |
| reflections | — (DB 함수로만) | 자기 것 읽기·추가 (수정 불가) | — |
| teacher_comments | 자기 반 학생 것 읽기·추가·수정 | — | — |
| class_insights | 자기 반 읽기 | — | — |
| weekly_reports | — | — | 자녀 것 읽기 |
| Storage problem-images | — | 자기 폴더 올리기·읽기 | — |

**추가 규칙**

- 선생님은 학생의 대화 원문(review_messages)과 문제 사진을 볼 수 없습니다. 학생 현황과 계획·회고 내용은 class_insights와 DB 함수(`get_lesson_overview`, `get_student_lesson_detail`)로만 봅니다.
- 학생의 plans·review_sessions·problems·reflections 추가는 DB 함수 `student_can_write`가 허용할 때만 됩니다. plans는 step plan, review_sessions와 problems는 step review, reflections는 step reflect로 검사합니다. 그래서 계획 없이 복습을 시작하거나, 끝낸 복습에 문제를 더하거나, 마감 뒤에 쓰는 일이 모두 막힙니다.
- 읽기는 마감 뒤에도 허용합니다. 학생은 마감된 수업도 기록 보기로 볼 수 있습니다.
- 테이블을 만들거나 연결하는 일(반 만들기, 학부모 연결, 동의, 복습 대화·힌트 저장, 복습 끝내기, 분석·리포트 저장)은 서버 API가 관리자 키로 합니다. 관리자 키는 RLS를 건너뛰기 때문에, API 안에서 로그인한 사람의 권한을 확인하고 학생용 API는 `student_can_write`를 직접 불러 확인해야 합니다(`lib/api/student.ts`의 `requireStudentCanWrite`).

## 8. API 목록과 응답 형식

서버 API는 11개입니다. 여기에 없는 데이터 작업은 모두 아래 `lib/db` 함수로 합니다.

### 서버 API (휘성)

| 주소 | 기능 ID | 하는 일 | 보내는 값 | 돌려받는 값 |
| --- | --- | --- | --- | --- |
| POST /api/classes | T3-01, COM-03 | 반·시간표 저장, 초대 코드 생성(`generate_code()`, 이미 있는 코드면 다시 만듦). 반 이름이 비었거나 20자 초과, 시간표 0개 또는 7개 초과, 시각이 HH:MM 형식이 아님, 요일 중복, 시작이 끝보다 늦음, 같은 선생님 다른 반과 시간 겹침(6장)이면 INVALID_INPUT. 시간표 저장이 실패하면 방금 만든 반을 지우고 SERVER_ERROR | name, schedules[{weekday, start_time, end_time}] | class_id, invite_code |
| GET /api/classes/check | COM-01, COM-04 | 학생 가입 전에 초대 코드가 있는지 확인. 없으면 INVALID_CODE를 돌려주고 화면은 가입을 진행하지 않음. 로그인 없이 호출. 반 참여 자체는 가입 트리거가 함(6장) | invite_code | class_name |
| POST /api/parent-links | COM-05, P1-01 | 연결 코드로 자녀 연결. 이미 연결된 코드이거나 이미 자녀가 있는 학부모면 ALREADY_LINKED | link_code | student_id, student_name |
| POST /api/consents | S1-01·02, P1-02·03 | 동의 저장 | student_id, items[{type, agreed}] | unlocked (학생 잠금 해제 여부) |
| POST /api/ai/plan | S2-02, AI-01 | 계획 질문과 선택지 만들기. '숙제 없음' 수업이면 INVALID_INPUT | lesson_id | question, plan_from, plan_to, options[{label, tasks[{plan_date, task}]}] |
| POST /api/ai/review | S3-02·03·09, AI-02 | 복습 대화 한 번(정리 답변이나 자유 질문). message가 비어 있고 대화가 없으면 AI의 첫 질문("오늘 뭘 배웠어?")을 돌려줌. 대화가 이미 있는데 message가 비어 있으면 INVALID_INPUT. 대화가 없는데 message가 있으면 INVALID_INPUT(대화는 항상 AI의 정리 질문으로 시작). 학생 메시지와 AI 답은 kind = chat으로 저장 | session_id, message(선택) | reply |
| POST /api/ai/hint | S3-05, AI-03 | 다음 단계 힌트 (최대 3), hints_used 1 올림. 같은 문제에 힌트를 동시에 요청해 충돌하면 LOCKED('힌트를 만드는 중이에요. 잠시 후 다시 시도해 주세요') | problem_id | level, hint |
| POST /api/ai/solution | S3-06, AI-04 | 전체 풀이. hints_used = 3일 때만, solution_viewed 기록 | problem_id | solution |
| POST /api/review/end | S3-08, AI-05 | 복습 끝내기. 학생 메시지(kind = chat)가 1개 이상 있어야 함(아니면 INVALID_INPUT). 대화는 항상 AI의 정리 질문으로 시작하므로 학생의 첫 메시지가 정리 질문에 대한 답. 요약·막힌 개념·ended_at 저장 | session_id | ok |
| GET /api/cron/insights | T2-02·04, AI-05·06 | 예약 작업: 생성 시각이 된 수업의 반 분석 (10장) | — | 처리한 수업 수 |
| GET /api/cron/weekly | P2, AI-07 | 예약 작업: 학부모 주간 리포트 생성 (10장) | — | 처리한 학생 수 |

`/api/classes/check`와 예약 작업 API를 빼고 모든 API는 로그인과 역할을 먼저 확인합니다. 학생용 AI·복습 API(`/api/ai/*`, `/api/review/end`)는 이어서 `student_can_write`로 확인합니다. `/api/ai/plan`은 step plan, 나머지는 step review로 검사합니다. 소속이 아닌 수업이면 FORBIDDEN, 그 밖에 안 되는 이유(동의 전, 수업 전, 마감 지남, 계획 전, 이미 끝낸 복습)면 LOCKED를 돌려줍니다. 학생 가입은 ① `/api/classes/check`로 코드 확인 → ② invite_code를 넣어 계정 만들기(트리거가 반 참여까지 처리) 순서로 진행합니다. 예약 작업 API는 로그인 대신 `Authorization: Bearer <CRON_SECRET>` 헤더를 확인합니다.

### 응답 형식

모든 API는 아래 두 모양 중 하나로만 답합니다.

```text
{ "ok": true, "data": { "invite_code": "A1B2C3" } }
{ "ok": false, "error": { "code": "LOCKED", "message": "학부모 동의 후 사용할 수 있어요" } }
```

| 오류 코드 | HTTP | 뜻 |
| --- | --- | --- |
| UNAUTHORIZED | 401 | 로그인 안 됨 (예약 작업 API는 CRON_SECRET이 틀림) |
| FORBIDDEN | 403 | 역할이나 소속이 맞지 않음 |
| LOCKED | 403 | 학부모 동의 전, 수업이 아직 안 끝남, 회고 마감이 지남, 계획을 아직 안 세움, 이미 끝낸 복습, 또는 같은 문제에 힌트를 동시에 요청함. message에 이유를 적음 |
| INVALID_CODE | 404 | 초대 코드·연결 코드가 없음 |
| ALREADY_LINKED | 409 | 이미 연결된 연결 코드이거나, 이미 자녀가 연결된 학부모 |
| INVALID_INPUT | 400 | 보낸 값이 빠졌거나 형식이 틀림, 또는 위 표에 적힌 조건을 어김 |
| HINT_LIMIT | 400 | 힌트 3단계를 넘김, 또는 힌트 3단계 전에 풀이 요청 |
| AI_ERROR | 502 | AI 호출 실패 |
| SERVER_ERROR | 500 | 그 밖의 서버 오류 |

화면은 message를 그대로 보여 주면 되도록, 오류 문구는 한국어 문장으로 씁니다.

### lib/db 함수 (건호)

화면은 아래 함수를 불러서 데이터를 읽고 씁니다. 함수 이름과 돌려주는 모양은 건호가 먼저 정해서 `lib/db`에 두고, 희찬은 그걸 불러 씁니다.

함수가 실패하면(로그인 전, 권한·마감 때문에 DB가 거부함, 값이 잘못됨, 네트워크 오류) 화면에 그대로 보여 줄 한국어 문장을 `message`에 담은 `Error`를 던집니다(throw). 화면은 `try/catch`로 받아 `e.message`를 보여 줍니다. 서버 API 응답의 `message`와 같은 규칙입니다.

| 함수 | 화면 | 하는 일 |
| --- | --- | --- |
| `getMyProfile()` | 공통 | 내 역할·이름·연결 코드 |
| `getTeacherCalendar(from, to)` | T0 | 시간표로 계산한 내 반들의 수업 + 수업별 끝남·기록·현황 여부. 현황 = class_insights 행이 있음 (T0-03 버튼 상태용) |
| `getLessonRecord(classId, date)` | T1 | 그 날 수업 기록 읽기. 기록 전이면 빈 값 |
| `saveLessonRecord(classId, date, record)` | T1 | 수업 기록 저장(topic, content, homework, points). 처음이면 lessons 행을 만들고, 있으면 수정. 숙제 마감일·마감 시각은 DB가 계산 |
| `getInsight(lessonId)` | T2 | class_insights + `get_lesson_overview` 결과(대상 학생별 현황, 이름 포함) + 학생별 코멘트 + 수업의 반 현황 생성 시각(insight_at) |
| `getStudentLessonDetail(lessonId, studentId)` | T2-03 | 학생 팝업용 계획·회고 내용 (`get_student_lesson_detail`) |
| `saveTeacherComment(lessonId, studentId, comment)` | T2-05 | 선생님 코멘트 저장·수정 |
| `getMyClasses()` | T3 | 내 반 목록, 시간표, 초대 코드 |
| `getClassStudents(classId)` | T3 | 반 학생 목록 |
| `getConsentStatus(studentId)` | S1, P1 | 동의 여부와 잠금 상태 |
| `getStudentCalendar(from, to)` | S0 | 시간표로 계산한 내 수업(반에 들어온 날 이후) + 수업별 진행 상태(10장)와 회고 마감 시각 |
| `getLessonForStudent(lessonId)` | S2, S3, S4 | 날짜·주제·숙제·숙제 마감일·회고 마감 시각·계획 기간 (뷰에서) |
| `getPlans(lessonId)`, `savePlans(lessonId, plans)` | S2 | 계획 읽기·저장. 저장은 한 번만(=계획 확정) |
| `openReview(lessonId)` | S3 | S3에 들어올 때 부름. 복습이 없으면 만들고, 있으면 대화·문제 목록을 돌려줌 (이어하기) |
| `createProblem(sessionId, imageFile)` | S3 | 사진 올리고 문제 만들기 (jpg·png, 10MB 이하) |
| `getLessonHistory(lessonId)` | 기록 보기, S4-05 | 그 수업의 내 계획, 복습 대화·문제 사진·힌트·풀이(끝내지 못하고 마감된 복습 포함), 회고 (읽기 전용). S4-05는 이 중 복습 부분만 씀 |
| `saveReflection(lessonId, reflection)` | S4 | 회고 저장 (한 번만) |
| `getReflectionPoints(lessonId)` | S4 | 회고 선택지용 강조 포인트. 복습을 끝낸 뒤에만 돌려줌 |
| `getChild()`, `getWeeklyReports(studentId)` | P1, P2 | 연결된 자녀(1명), 주간 리포트 목록 |

## 9. AI 함수 규칙

문기는 `lib/ai`에 함수 7개를 만들고, 휘성의 서버 API가 그 함수를 부릅니다. AI 함수는 받은 값만 가지고 답을 만들 뿐 DB를 읽거나 쓰지 않습니다. 데이터를 모아 넘기고 결과를 저장하는 일은 서버 API가 합니다. 아래에서 `lesson`은 수업 기록 전체 `{ topic, content, homework, homework_due, points }`입니다.

| 함수 | 기능 ID | 받는 값 | 돌려주는 값 | 부르는 API |
| --- | --- | --- | --- | --- |
| planQuestion | AI-01 | lesson, today, plan_from, plan_to | question, options[{label, tasks[{plan_date, task}]}] (2\~3개, plan_date는 계획 기간 안) | /api/ai/plan |
| reviewReply | AI-02 | lesson, history[](그 복습의 kind = chat 메시지만, 시간 순서. 힌트·풀이는 넣지 않음), message(비어 있으면 첫 질문) | reply | /api/ai/review |
| nextHint | AI-03 | lesson, image, level(1\~3), previous_hints[] | hint | /api/ai/hint |
| fullSolution | AI-04 | lesson, image, previous_hints[] | solution | /api/ai/solution |
| summarizeReview | AI-05 | topic, messages[], problems[{hints_used, solution_viewed}] | summary, stuck_concepts[] | /api/review/end, /api/cron/insights |
| analyzeClass | AI-06 | topic, points, 대상 학생별 summary·stuck_concepts·힌트와 풀이 본 횟수·회고 | stuck_concepts[] (3개 이하), suggestion | /api/cron/insights |
| writeWeeklyReport | AI-07 | 리포트 기간의 통계(plan_rate, review_count, avg_understanding), 계획, 끝낸 복습의 요약, 회고 | ai_summary (3\~5문장, 학생은 '자녀'로 지칭) | /api/cron/weekly |

| 규칙 | 내용 |
| --- | --- |
| 파일 구성 | 함수는 `lib/ai/functions/`, 기능 명세 6장의 공통 규칙 프롬프트는 `lib/ai/rules.ts`, 설정은 `lib/ai/config.ts` 한 곳에만 |
| 공통 규칙 | 기능 명세 6장의 규칙(지식, 답변 범위, 수업 기록 활용, 기록이 부실할 때, 정답 공개, 말투, 표기, 안전장치)을 `rules.ts`에 모아 모든 함수의 프롬프트에 넣음. 선생님·학부모가 읽는 글은 존댓말이라 `rules.ts`의 덧붙이는 규칙(AI-06 `CLASS_ANALYSIS_RULES`, AI-07 `WEEKLY_REPORT_RULES`)을 공통 규칙 뒤에 붙여 말투를 바꿈. 안전장치(유해 표현 필터)는 AI 답을 돌려주기 전에 `rules.ts`의 검사 함수로 한 번 더 거름. 표기 규칙을 어기고 섞여 온 마크다운 강조 기호(짝이 맞는 \*\*·\_\_·백틱, 줄 앞 #·코드 울타리)는 `rules.ts`의 `stripMarkdown()`으로 걷어 낸 뒤 돌려줌(곱셈 \* 등 수식은 그대로) |
| config.ts | 기능별 Claude 모델 이름, 과목 `SUBJECT = '수학'`, 학년 `GRADE = '고2'`. 프롬프트는 이 상수를 넣어 씀 |
| 이름 금지 | 학생 이름을 받거나 보내지 않음. 기록이 필요하면 pseudonym_id만 씀. AI-07 문장에서는 학생을 '자녀'라고 부르게 함 |
| 응답 형식 | AI가 JSON으로 답하게 하고, 위 표의 모양인지 검사한 뒤 돌려줌. 형식이 틀리면 한 번 다시 요청하고, 그래도 틀리면 오류 |
| 문제 사진 | 서버 API가 Storage에서 사진(jpg·png)을 읽어 image로 넘김 |
| 가짜 응답 | 실제 AI를 부르지 않고도 개발할 수 있도록, 같은 모양의 가짜 답을 돌려주는 `lib/ai/mock.ts`를 먼저 만듦. 환경 변수 `AI_MOCK=true`이면 가짜 답 사용 |

## 10. 시간 규칙과 자동 실행

시각은 DB에 세계 표준시(UTC)로 저장하고, 화면에 보여 줄 때와 날짜를 계산할 때는 한국 시간(Asia/Seoul)을 씁니다. 날짜 계산은 각자 만들지 않고 `lib/utils/time.ts`의 함수만 씁니다. 같은 규칙을 DB에서는 `lesson_times()`가 계산하므로, 두 곳의 결과가 같아야 합니다.

| 규칙 | 내용 |
| --- | --- |
| 한 주의 시작 | 월요일 |
| 달력의 수업 | 달력(T0·S0)의 수업은 class_schedules로 계산해서 보여 줌. 반을 만든 날부터 시작. 학생 S0에는 반에 들어온 날(당일 포함) 이후 수업만. lessons 행은 선생님이 T1에서 기록을 처음 저장할 때만 만들어짐 |
| 다음 수업 | 같은 반 시간표에서 그 수업 바로 다음에 오는 수업 |
| 숙제 마감일 | 다음 수업 날 |
| 회고 마감 | 다음 수업 전날 21:30. 다음 수업 전날이 그 수업 당일이면(연속 요일 반) 다음 수업 시작 3시간 30분 전. 이 시각이 지나면 그 수업의 계획·복습·회고 쓰기가 모두 막힘 |
| 반 현황 생성 시각 | 다음 수업 전날 22:00. 연속 요일 반이면 다음 수업 시작 3시간 전. 예약 작업이 10분마다 돌기 때문에 실제로는 이 시각부터 10분 안에 만들어짐 |
| 늦게 저장한 기록 | lessons.created_at이 reflect_deadline보다 늦은 수업은 반 현황을 만들지 않음 (T2 버튼 계속 꺼짐) |
| 계획 기간 | 계획을 세우는 날(한국 시간)부터 다음 수업 전날까지. 세우는 날이 다음 수업 전날보다 늦으면 그날 하루 |
| 대상 학생 (T2) | 반에 들어온 날(한국 시간)이 수업 날짜 이하이고, 학부모 guardian 동의 시각이 반 현황 생성 시각 전인 학생 |
| 리포트 기간 | 지난주 일요일 21:00 \~ 이번 주 일요일 21:00. 계획·회고는 created_at, 복습은 ended_at(끝낸 복습만), 코멘트는 updated_at이 이 안에 있으면 그 주 리포트에 씀 |
| 수업이 열리는 때 | 시간표상 끝나는 시각이 지나면 선생님은 기록할 수 있음. 학생은 기록이 저장된 수업만 들어가서 계획·복습·회고를 할 수 있음 |

**학생 수업 진행 상태 (S0, `getStudentCalendar`)**

| 상태 | 조건 (위에서부터 먼저 맞는 것) | 누르면 |
| --- | --- | --- |
| 완료 | 그 수업의 reflections 행이 있음 | history (기록 보기) |
| 마감 | 지금이 회고 마감 시각 이후 (기록이 없었던 수업도 포함. 시각은 `getLessonTimes()`로 계산) | history (기록 보기). 기록이 없었던 수업은 lessons 행이 없으므로 '마감' 표시만 하고 열리지 않음 |
| 잠금 | 수업이 안 끝났거나 lessons 행이 없음. 끝났는데 기록 전이면 '선생님이 아직 수업 기록을 쓰지 않았어요' | 열리지 않음 |
| 회고 남음 | review_sessions.ended_at이 있음 | reflect (S4) |
| 복습 중 | plans가 있거나 '숙제 없음' 수업 | review (S3) |
| 계획 전 | 그 밖의 경우 | plan (S2) |

**proxy.ts 화면 이동 규칙 (COM-02, 문기)**

| 역할 | 상태 | 보내는 곳 |
| --- | --- | --- |
| 로그인 전 | 로그인·가입 화면 밖에 들어갈 때 | /login |
| 선생님 | 항상 (학생·학부모 화면은 막음) | /teacher |
| 학생 | `is_student_unlocked`가 false (본인 동의 전 또는 학부모 동의 전) | /student/onboarding (S1, 대기 화면 포함) |
| 학생 | 잠금 해제됨 | /student 아래 화면 (선생님·학부모 화면은 막음) |
| 학부모 | 자녀 연결 전, 또는 guardian·overseas_transfer 동의 전 | /parent/consent (P1) |
| 학부모 | 동의 완료 | /parent 아래 화면 (선생님·학생 화면은 막음) |

로그인 직후에는 / 로 보내고, proxy.ts가 위 표에 따라 알맞은 화면으로 다시 보냅니다. proxy.ts는 화면 이동만 정하므로, 같은 조건을 RLS와 서버 API가 다시 검사합니다.

### 예약 작업

| 작업 | 주소 | 실행 | 하는 일 |
| --- | --- | --- | --- |
| 반 현황 | /api/cron/insights | 10분마다 | insight_at이 지났고, class_insights가 없고, 늦게 저장한 기록이 아닌 수업마다: ① 끝내지 않은 복습 중 학생 메시지가 있는 것(ended_at 없음, summary 없음)에 AI-05 실행 ② 대상 학생의 활동(6장 class_insights.has_activity)이 없으면 has_activity = false로 저장(AI 안 부름) ③ 있으면 AI-06을 실행해 저장. 한 번에 최대 2개 수업, 남은 수업은 다음 실행에서 |
| 주간 리포트 | /api/cron/weekly | 일요일 21:00\~23:50 (10분마다) | 이번 리포트 기간의 weekly_reports가 아직 없는 학생(반에 속한 모든 학생)마다: 통계 계산, 활동이 있으면 AI-07, 없으면 has_activity = false. 리포트 기간 안에 저장된 선생님 코멘트를 comments에 복사. 한 번에 최대 10명, 남은 학생은 다음 실행에서 |

두 작업 모두 이미 만든 행은 건너뛰므로 여러 번 돌아도 결과가 겹치지 않습니다. 한 번에 처리하는 양을 제한해서 Vercel 함수 실행 시간 안에 끝나게 하고, 두 API 파일에는 `export const maxDuration = 60`을 둡니다.

**supabase/cron.sql (문기)**

pg_cron이 pg_net으로 서버 API를 부릅니다. 배포 주소와 CRON_SECRET은 파일에 적지 않고, 휘성이 Supabase Vault에 app_url, cron_secret이라는 이름으로 넣어 둡니다. 시각은 UTC로 적습니다(한국 시간 일요일 21:00 = UTC 일요일 12:00).

```text
create extension if not exists pg_cron;
create extension if not exists pg_net;

select cron.schedule('ieum-insights', '*/10 * * * *', $$
  select net.http_get(
    url := (select decrypted_secret from vault.decrypted_secrets where name = 'app_url') || '/api/cron/insights',
    headers := jsonb_build_object('Authorization', 'Bearer ' ||
      (select decrypted_secret from vault.decrypted_secrets where name = 'cron_secret')),
    timeout_milliseconds := 60000);
$$);

select cron.schedule('ieum-weekly', '*/10 12-14 * * 0', $$  -- 일요일 21:00~23:50 (KST)
  ... 위와 같고 주소만 /api/cron/weekly ...
$$);
```

- 배포 주소가 정해진 뒤 문기가 Supabase SQL 편집기에서 한 번 실행합니다. 같은 이름으로 다시 실행하면 덮어씁니다.
- 내 컴퓨터에서 개발할 때는 예약 작업이 돌지 않습니다. 확인할 때는 `CRON_SECRET` 헤더를 붙여 `/api/cron/insights`를 직접 불러 봅니다.

## 11. 환경 변수와 비밀키

비밀키는 코드에 직접 적지 않고 `.env.local` 파일에만 둡니다. 이 파일은 GitHub에 올라가지 않도록 뼈대에서 막아 둡니다.

| 이름 | 용도 | 쓰는 곳 | 비밀 여부 |
| --- | --- | --- | --- |
| NEXT_PUBLIC_SUPABASE_URL | Supabase 주소 | 화면·서버 | 공개돼도 됨 |
| NEXT_PUBLIC_SUPABASE_ANON_KEY | 일반 접속 키 (RLS 적용) | 화면·서버 | 공개돼도 됨 |
| SUPABASE_SERVICE_ROLE_KEY | 관리자 키 (RLS 무시) | 서버 API만 | 비밀 |
| ANTHROPIC_API_KEY | Claude API 키 | `lib/ai`만 | 비밀 |
| AI_MOCK | true이면 AI 대신 가짜 답 사용 | `lib/ai` | — |
| CRON_SECRET | 예약 작업 호출 확인용. Supabase Vault의 cron_secret과 같은 값 | 예약 작업 API | 비밀 |

Supabase 화면에서는 일반 접속 키가 publishable key나 anon key라는 이름으로, 관리자 키가 secret key나 service_role key라는 이름으로 보일 수 있습니다.

| 규칙 | 내용 |
| --- | --- |
| 이름 규칙 | NEXT_PUBLIC_으로 시작하는 변수만 화면에서 쓸 수 있음. 비밀키에는 절대 붙이지 않음 |
| 전달 | 휘성이 개인 메시지로 한 명씩 전달. 구글독스, 단체방 공지, GitHub 이슈에는 붙이지 않음 |
| 배포 | Vercel 환경 변수와 Supabase Vault(app_url, cron_secret)에는 휘성이 직접 넣음 |
| 실수했을 때 | 비밀키가 GitHub에 올라갔거나 공개됐으면 바로 휘성에게 알리고, 휘성이 키를 새로 발급 (CRON_SECRET이면 Vault 값도 같이 바꿈) |

### 배포 절차

배포는 코드 폴더가 아니라 Vercel과 Supabase 화면에서 하는 설정입니다. 그래서 4장 폴더 구조에는 나오지 않습니다. 처음 배포할 때는 아래 순서대로 하고, 한 단계가 끝나면 다음 담당자에게 알립니다.

| 순서 | 할 일 | 담당 | 언제 |
| --- | --- | --- | --- |
| 1 | Supabase SQL Editor에서 `supabase/migrations/`의 파일을 날짜 순서대로 실행해 테이블·RLS·DB 함수·트리거를 만듦. 이미 실행한 파일은 다시 실행하지 않음 | 건호 | 첫 배포 전, 그리고 마이그레이션이 바뀔 때마다 |
| 2 | Supabase 로그인 설정에서 이메일 확인(Confirm email)을 끔. 이메일 인증은 만들지 않기 때문(기능 명세 9장). 켜 두면 가입한 사람이 메일을 확인하기 전까지 로그인할 수 없음 | 휘성 | 첫 배포 전 한 번 |
| 3 | Vercel에서 GitHub 저장소를 연결. Next.js는 자동으로 알아보므로 설정 파일은 필요 없음. main 브랜치를 실제 배포(Production)로 지정 | 휘성 | 첫 배포 때 한 번 |
| 4 | Vercel 환경 변수에 위 표의 값을 넣음: NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY, ANTHROPIC_API_KEY, CRON_SECRET. AI_MOCK은 넣지 않음 | 휘성 | 첫 배포 때, 그리고 키가 바뀔 때 |
| 5 | 첫 배포가 끝나면 배포 주소(예: https://ieum.vercel.app)를 확인해 팀에 알림. 이 주소를 Supabase 로그인 설정의 Site URL에도 넣음 | 휘성 | 첫 배포 직후 |
| 6 | Supabase Vault에 app_url(배포 주소)과 cron_secret(CRON_SECRET과 같은 값)을 넣음 | 휘성 | 배포 주소가 정해진 뒤 |
| 7 | Supabase SQL 편집기에서 `supabase/cron.sql`을 실행해 예약 작업을 등록 (10장) | 문기 | 6번이 끝난 뒤 |
| 8 | `CRON_SECRET` 헤더를 붙여 배포 주소의 `/api/cron/insights`를 직접 불러 정상 응답이 오는지 확인. 10분 뒤 Supabase의 cron.job_run_details에 실행 기록이 쌓였는지 확인 | 문기 | 7번 직후 |

**그 뒤의 배포**

- main에 PR이 합쳐지면 Vercel이 알아서 다시 배포합니다. 따로 할 일은 없습니다.
- PR을 main에 합치는(Merge) 일은 휘성만 합니다. Vercel이 무료(Hobby) 요금제라 Vercel 계정 주인(휘성)이 아닌 사람이 만든 커밋은 배포가 막힐 수 있기 때문입니다. 다른 팀원은 PR 확인(Approve)까지만 합니다.
- PR을 올리면 Vercel이 미리보기 주소를 만들어 줍니다. 미리보기도 같은 Supabase DB를 쓰므로, 미리보기에서 만든 데이터도 실제 데이터에 남습니다. 같은 요금제 제한으로 휘성이 아닌 사람의 PR은 미리보기가 만들어지지 않을 수 있습니다.
- Vercel 환경 변수를 바꾸면 다시 배포해야 반영됩니다 (휘성).
- 배포 주소가 바뀌면 Vault의 app_url과 Supabase의 Site URL을 바꿉니다 (휘성). 예약 작업 간격을 바꾸면 `cron.sql`을 고쳐 다시 실행합니다 (문기).

## 12. 협업 규칙

main 브랜치는 항상 실행되는 상태로 유지합니다. 작업은 기능 ID 단위로 작게 나눠서 올립니다.

**작업 순서**

1. 작업 전에 main을 최신으로 받음 (`git pull`)
2. 새 브랜치를 만듦 (5장 이름 규칙, 예: hc/S3-05-hint-button)
3. 자기 담당 폴더에서만 코딩
4. 내 컴퓨터에서 실행해 확인 (`npm run dev`)
5. PR을 올리고 다른 팀원 1명이 확인한 뒤 휘성이 합침 (11장 "그 뒤의 배포")

| 항목 | 규칙 |
| --- | --- |
| main | 직접 올리지 않음. 반드시 PR로만 합치고, 합치는(Merge) 사람은 휘성 (Vercel 무료 요금제 제한, 11장) |
| PR 내용 | 제목은 [기능ID] 한 일. 본문에 바뀐 점, 확인 방법, 화면 작업이면 캡처 1장 |
| PR 크기 | 기능 하나, 하루 안에 끝나는 크기. 하루가 끝나면 미완성이라도 올리고 제목에 [작업중] |
| 다른 사람 폴더 | 직접 고치지 않고, GitHub 이슈나 메시지로 담당자에게 요청 |
| 기다리지 않기 | 희찬은 `lib/db` 함수가 없으면 같은 모양의 가짜 데이터로 화면을 먼저 만듦. 휘성은 `AI_MOCK=true`로 서버 API를 먼저 만듦 |
| DB 변경 | 이미 실행한 migration 파일은 고치지 않고, 바꿀 내용은 새 파일(`YYYYMMDDHHMMSS_설명.sql`)로 추가 |
| 가짜 데이터 | 먼저 `scripts/create-test-users.mjs`로 테스트 계정과 반을 만든 뒤 `supabase/seed.sql`을 실행. 건호가 제공: 선생님 1명, 반 1개(화·목 19:00\~21:00), 학생 3명(2명은 학부모 연결·동의 완료, 1명은 동의 전), 학부모 2명, 지난 2주 수업 기록과 학생 계획·복습·회고, 그 수업들의 class_insights와 weekly_reports |
| 명세서 | 코드와 명세서가 다르면 명세서부터 맞춤. 아래 "명세서와 코드를 함께 고치는 규칙"을 따름 |
| 막혔을 때 | 30분 넘게 막히면 팀에 공유. AI에게는 오류 메시지를 그대로 붙여 넣어 물어봄 |

**AI에게 작업을 시킬 때**

- 처음에 "CLAUDE.md의 규칙을 지켜줘"라고 말합니다.
- 기능 ID와 담당 폴더를 같이 알려줍니다. 예: "S3-05 단계별 힌트 버튼을 app/student/lessons/[lessonId]/review/ 안에만 만들어줘"
- AI가 새 라이브러리 설치, 테이블 변경, 다른 폴더 수정, 기능 명세서 9장에 있는 기능을 만들려고 하면 멈추고 팀에 먼저 물어봅니다.

### 명세서와 코드를 함께 고치는 규칙

명세서가 코드보다 먼저입니다. 코딩하다가 명세서와 다르게 만들어야 하거나, 명세서가 틀렸거나 빠졌거나 모호한 곳을 발견하면 아래 순서를 지킵니다. 명세서와 코드가 어긋난 채로 main에 합쳐지면, 다른 팀원의 AI가 틀린 명세서를 보고 코딩하게 됩니다.

**명세서에 적는 것과 코드 주석으로 두는 것**

명세서에는 두 사람 이상의 코드가 맞물리는 약속만 적습니다. 아래 순서(멈추고, 공유하고, 같이 고치기)는 이 약속이 비었거나 달라질 때만 지킵니다. 다른 담당자가 몰라도 되는 내부 처리는 담당자가 정하고, 코드 주석에 무엇을 왜 그렇게 했는지 한 줄 남깁니다. 이때는 멈추거나 명세서를 고치지 않습니다.

| 명세서에 적음 (약속) | 코드 주석으로 둠 (내부 처리) |
| --- | --- |
| 기능이 하는 일과 화면에 보이는 동작 (기능 명세서) | 한 사람의 코드 안에서만 쓰는 함수·변수·값 |
| 화면·서버 API·AI 함수·DB 사이에 주고받는 값의 이름·모양·뜻 (예: AI 함수의 history에 어떤 메시지를 넣는지) | 저장 순서, 실패했을 때 되돌리는 방법, 재시도 방식 |
| 서버 API가 돌려주는 오류 코드와 그 조건 | 서버 API 밖으로 나가지 않는 내부 오류 구분 (로그용) |
| 테이블·컬럼·권한(RLS)·DB 함수 | 쿼리 정렬, 묶어 읽기 같은 구현 방법 |

헷갈리면 "다른 담당자가 이걸 모르고 코딩하면 어긋나는가?"로 판단합니다. 어긋나면 약속이므로 명세서에, 어긋나지 않으면 코드 주석에 둡니다.

1. 멈춥니다. AI가 빈칸을 추측으로 채우거나 명세서와 다른 코드를 만들게 두지 않습니다.
2. 팀에 공유합니다. GitHub 이슈를 만들고 제목에 [명세서]와 기능 ID를 붙입니다(예: [명세서] S3-05 힌트 단계를 문제마다 세는지). 다른 담당자의 폴더나 공통 규칙에 걸리면 그 담당자와 관리자(휘성)를 부릅니다.
3. 결정되면 같은 PR에서 코드와 명세서를 함께 고칩니다. 무엇을 만드는지가 바뀌면 `docs/feature-spec.md`, 어떻게 만드는지가 바뀌면 `docs/architecture-spec.md`, 요약이 바뀌면 `CLAUDE.md`도 고칩니다. 명세서만 먼저 고치는 PR도 됩니다.
4. 고친 명세서의 부록(변경 이력)에 날짜와 한 줄 요약을 적습니다.
5. PR 본문의 명세서 체크리스트를 채웁니다. `docs/`나 `CLAUDE.md`가 바뀐 PR은 관리자(휘성)가 확인한 뒤 합칩니다.
6. 합쳐지면 관리자(휘성)가 팀 공유 문서(docx·구글독스)를 `docs/`와 같게 맞춥니다.

**AI에게 줄 말**

- "명세서와 다르게 만들어야 하거나 명세서에 없는 약속(12장 표)이면, 코드를 고치기 전에 멈추고 알려줘. 내부 처리는 코드 주석으로 남겨줘."
- "결정한 내용대로 코드를 고치고, docs/의 명세서와 변경 이력도 같이 고쳐줘."

## 부록. 변경 이력

| 날짜 | 내용 |
| --- | --- |
| 2026.11.24 | 초안 |
| 2026.12.04 (최종본) | Next.js 16 이름에 맞춰 middleware.ts를 proxy.ts로 표기, 폴더 구조에 lib/api·scripts·docs 추가, DB 함수 get_my_access 추가, 명세서와 코드를 함께 고치는 규칙(12장) 추가 |
| 2026.12.04 | 기능 명세서 검토 반영본에 맞춰 수정. 가입: 학생 반 참여를 가입 트리거로 옮겨 /api/classes/join 삭제(서버 API 11개), NO_RECORD 삭제. 일관성: 잠금·쓰기 조건을 DB 함수 is_student_unlocked·student_can_write 하나로 통일, lessons 시각 값을 트리거가 계산, 서버만 쓰는 값과 시각 값을 트리거로 강제, 기록 보기용 getLessonHistory 추가. 담당: middleware.ts와 예약 작업 실행 설정을 휘성에서 문기로 옮김. 예약 실행: Vercel Cron을 Supabase pg_cron으로 바꾸고 vercel.json 삭제, supabase/cron.sql 추가, 작업 이름을 /api/cron/insights(10분마다)와 /api/cron/weekly(일요일 21:00\~)로 변경. AI: Claude로 확정(ANTHROPIC_API_KEY, config.ts에 과목·학년 상수), AI-01 선택지 모양 확정, AI 입력에 수업 기록 전체 추가. DB: classes.grade 삭제, lessons에 reflect_deadline·insight_at 추가와 homework_due 자동 계산, teacher_comments 테이블 추가(15개), class_insights는 AI 결과만 저장, weekly_reports에 기간·코멘트 복사본·활동 여부 추가, parent_links 1:1, 회고·계획 값 제약 수정, DB 함수 목록 추가. 권한: 회고 마감 뒤 쓰기 금지, 선생님은 DB 함수로 계획·회고 내용 확인. API: ALREADY_LINKED 추가, 복습 끝내기 조건 추가. 화면: 기록 보기(history) 경로, 화면 공통 규칙, 학생 진행 상태 계산, middleware 이동 규칙 추가. 배포: 11장에 배포 절차(순서·담당·시점) 추가 |
| 2026.12.04 (T3-01) | POST /api/classes 기준 추가: 반 이름 1\~20자, 시간표 1\~7개, 시각 HH:MM, 시간 겹침은 같은 요일 [시작, 끝) 기준(맞닿으면 겹침 아님), 시간표 저장 실패 시 만든 반을 지우고 SERVER_ERROR |
| 2026.12.07 | 11장·12장: Vercel 무료(Hobby) 요금제 제한 때문에 PR을 main에 합치는 일은 휘성만 하도록 정함 |
| 2026.12.07 | 12장에 명세서에 적는 것(두 사람 이상의 코드가 맞물리는 약속)과 코드 주석으로 두는 것(내부 처리)의 기준 추가. 내부 처리는 멈추거나 명세서를 고치지 않고 코드 주석으로 남김 |
| 2026.12.07 | 8장 lib/db 함수: 실패하면 화면에 보여 줄 한국어 문장을 message에 담은 Error를 던지고, 화면은 catch해서 e.message를 보여 주는 약속 추가 |
| 2026.12.07 | /api/ai/review: 대화가 있는데 message가 비어 있으면 INVALID_INPUT, 메시지는 kind = chat으로 저장. AI-02 history는 kind = chat 메시지만 넘김 |
| 2026.12.08 | 2장 요청 경로: 로그인·가입·로그아웃(supabase.auth)만 화면에서 직접 부르는 예외 추가 (#81) |
| 2026.12.10 | /api/ai/review: 대화가 없는데 message가 있으면 INVALID_INPUT (대화는 항상 AI의 정리 질문으로 시작) |
| 2026.12.10 | 4장 빈 상태 문구에 T2 '반 현황은 {M월 D일 HH:mm}에 만들어져요'(생성 전)·'많이 막힌 개념이 없어요'(T2-02 막힌 개념 0개) 추가. /api/ai/hint: 같은 문제에 힌트를 동시에 요청해 충돌하면 SERVER_ERROR 대신 LOCKED (#100) |
| 2026.12.11 | 8장 lib/db 함수: getInsight가 수업의 반 현황 생성 시각(insight_at)도 돌려줌. T2 생성 전 문구 '반 현황은 {M월 D일 HH:mm}에 만들어져요' 표시용 (#103) |
| 2026.12.11 | 9장 AI 공통 규칙: 선생님·학부모가 읽는 글(AI-06·07)은 rules.ts의 덧붙이는 규칙으로 존댓말 (#107) |
| 2026.12.12 | 9장 AI 공통 규칙에 표기(마크다운·LaTeX 없이 일반 글자) 추가, AI 답을 돌려주기 전에 rules.ts의 stripMarkdown()으로 마크다운 강조 기호를 걷어 냄 (#115) |
