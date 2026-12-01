# 이음

학원 수업을 학생의 복습 습관으로 이어주는 학원용 AI 학습코치. AI 혁명 11팀(휘성·희찬·문기·건호)

- 무엇을 만드나: [`docs/feature-spec.md`](./docs/feature-spec.md) — 이음 기능 명세서
- 어떻게 만드나: [`docs/architecture-spec.md`](./docs/architecture-spec.md) — 이음 아키텍처·통일 명세서
- AI로 코딩할 때 규칙: [`CLAUDE.md`](./CLAUDE.md) — Claude Code는 이 파일을 자동으로 읽습니다

지금은 **뼈대 단계**입니다. 화면 11종은 빈 페이지, 서버 API 12개는 "아직 만들지 않음"을 돌려주는 빈 틀이고, DB 테이블·권한 SQL과 공통 함수가 준비되어 있습니다.

## 1. 내 컴퓨터에서 처음 실행하기 (모든 팀원)

준비물: [Node.js](https://nodejs.org) 22 이상, Git

```bash
git clone https://github.com/jeonghwiseong-design/-AI-revolution-team-11.git
cd -AI-revolution-team-11
npm install
cp .env.example .env.local   # 값은 휘성이 개인 메시지로 전달
npm run dev
```

브라우저에서 http://localhost:3000 을 엽니다.

| 명령 | 하는 일 |
| --- | --- |
| `npm run dev` | 개발 서버 실행 (코드를 고치면 바로 반영) |
| `npm run lint` | 코드 규칙 검사 |
| `npm run build` | 배포용 빌드. PR 올리기 전에 통과 확인 |

## 2. Supabase 처음 설정 (휘성·건호, 프로젝트당 한 번)

1. Supabase 대시보드 > **SQL Editor**에서 `supabase/migrations/20261201000000_init.sql` 전체를 붙여 넣고 실행합니다. 테이블 14개, 값 제약, RLS, 문제 사진 버킷(`problem-images`)이 만들어집니다.
2. **Authentication 설정의 Email 항목에서 'Confirm email'(이메일 확인)을 끕니다.** 켜져 있으면 가입 직후 로그인 상태가 되지 않아 학생의 반 참여(`/api/classes/join`)가 실패합니다.
3. `.env.local`에 주소와 키를 넣은 뒤 테스트 계정을 만듭니다.
   ```bash
   node --env-file=.env.local scripts/create-test-users.mjs
   ```
4. SQL Editor에서 `supabase/seed.sql`을 실행해 가짜 데이터를 넣습니다. 여러 번 실행해도 됩니다.

### 테스트 계정 (비밀번호 모두 `ieum1234!`)

| 계정 | 역할 | 상태 |
| --- | --- | --- |
| teacher1@ieum.test | 선생님 | 반 1개 (중2 수학A, 화·목 19:00~21:00, 초대 코드 `TESTAB`) |
| student1@ieum.test | 학생 | 동의 완료, 최근 수업 계획·복습·회고 완료 |
| student2@ieum.test | 학생 | 동의 완료 |
| student3@ieum.test | 학생 | 동의 전 (잠금 화면 확인용) |
| parent1@ieum.test | 학부모 | student1과 연결, 동의 완료 |
| parent2@ieum.test | 학부모 | student2와 연결, 동의 완료 |

## 3. 폴더와 담당

| 폴더 | 담당 | 하는 일 |
| --- | --- | --- |
| `app/(auth)`, `app/teacher`, `app/student`, `app/parent`, `components/` | 희찬 | 화면 |
| `app/api/`, `lib/api/`, `lib/supabase/`, `lib/utils/`, `proxy.ts`, `vercel.json`, `docs/` | 휘성 | 서버 API, 예약 작업, 공통 설정, 명세서 |
| `lib/ai/` | 문기 | AI 프롬프트와 AI 함수 |
| `lib/db/`, `types/`, `supabase/`, `scripts/` | 건호 | DB, 조회·저장 함수, 가짜 데이터 |

각 파일 맨 위 주석에 담당자와 할 일(`TODO(이름)`)이 적혀 있습니다. 자세한 설명은 [아키텍처 명세서](./docs/architecture-spec.md) 4장 "폴더별 역할"을 봅니다.

## 4. 작업 흐름

1. `git pull` → 브랜치 만들기 `이니셜/기능ID-설명` (예: `hc/S3-05-hint-button`)
2. 자기 담당 폴더에서만 작업, `npm run dev`로 확인
3. `npm run lint`, `npm run build` 통과 확인
4. 커밋·PR 제목 `[기능ID] 한 일` → PR을 올리고 팀원 1명이 확인한 뒤 합침

## 5. 배포 (휘성)

Vercel에서 이 저장소를 연결하고, **Settings > Environment Variables**에 `.env.example`의 변수를 모두 넣습니다. `CRON_SECRET`을 넣으면 Vercel이 예약 작업을 부를 때 자동으로 인증 헤더를 붙입니다.

예약 작업 시각(`vercel.json`)은 UTC 기준이며, 지금은 예시로 매일·일요일 **한국 시간 23:30**(UTC 14:30)으로 넣어 두었습니다. 그날 마지막 수업이 끝난 뒤로 확정해야 합니다.
