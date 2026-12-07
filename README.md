# 이음

학원 수업을 학생의 복습 습관으로 이어주는 학원용 AI 학습코치(고2 수학). AI 혁명 11팀(휘성·희찬·문기·건호)

- 무엇을 만드나: [`docs/feature-spec.md`](./docs/feature-spec.md) — 이음 기능 명세서 (최종본)
- 어떻게 만드나: [`docs/architecture-spec.md`](./docs/architecture-spec.md) — 이음 아키텍처·통일 명세서 (최종본)
- AI로 코딩할 때 규칙: [`CLAUDE.md`](./CLAUDE.md) — Claude Code는 이 파일을 자동으로 읽습니다

지금은 **뼈대 단계**입니다. 화면 11종과 기록 보기는 빈 페이지, 서버 API 11개는 "아직 만들지 않음"을 돌려주는 빈 틀이고, DB 테이블·권한·DB 함수 SQL과 공통 함수가 준비되어 있습니다.

## 0. 명세서가 먼저입니다

코딩하다가 명세서와 다르게 만들어야 하거나, 명세서가 틀렸거나 빠졌거나 모호한 곳을 발견하면:

1. **멈춥니다.** AI가 추측으로 채우게 두지 않습니다.
2. **공유합니다.** GitHub 이슈 제목에 `[명세서]`와 기능 ID를 붙입니다. 예: `[명세서] S3-05 힌트 단계를 문제마다 세는지`
3. **같은 PR에서 코드와 명세서를 함께 고칩니다.** `docs/feature-spec.md`(무엇을)·`docs/architecture-spec.md`(어떻게)·`CLAUDE.md`(요약)와 부록 변경 이력까지.
4. PR 템플릿의 명세서 체크리스트를 채웁니다. `docs/`·`CLAUDE.md`가 바뀐 PR은 휘성이 확인하고, 합쳐지면 팀 공유 문서(docx)도 맞춥니다.

자세한 규칙은 [통일 명세서 12장](./docs/architecture-spec.md#명세서와-코드를-함께-고치는-규칙)에 있습니다.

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

1. Supabase 대시보드 > **SQL Editor**에서 `supabase/migrations/`의 파일을 **날짜 순서대로** 실행합니다. 이미 실행한 파일은 다시 실행하지 않습니다.
   - `20261201000000_init.sql`: 테이블, 값 제약, RLS, 문제 사진 버킷(`problem-images`)
   - `20261204000000_final_spec.sql`: 명세서 최종본 반영 (테이블 15개, 마감 시각 계산, 쓰기 조건 함수, 가입 때 반 참여)
2. **Authentication 설정의 Email 항목에서 'Confirm email'(이메일 확인)을 끕니다.** 이메일 인증은 만들지 않습니다(기능 명세서 9장).
3. `.env.local`에 주소와 키를 넣은 뒤 테스트 계정과 테스트 반을 만듭니다. 학생은 가입할 때 초대 코드로 반에 들어가므로 이 스크립트가 반을 먼저 만듭니다.
   ```bash
   node --env-file=.env.local scripts/create-test-users.mjs
   ```
4. SQL Editor에서 `supabase/seed.sql`을 실행해 가짜 데이터를 넣습니다. 여러 번 실행해도 됩니다.

### 테스트 계정 (비밀번호 모두 `ieum1234!`)

| 계정 | 역할 | 상태 |
| --- | --- | --- |
| teacher1@ieum.test | 선생님 | 반 1개 (고2 수학A, 화·목 19:00~21:00, 초대 코드 `TESTAB`) |
| student1@ieum.test | 학생 | 동의 완료, 가장 최근 수업 계획·복습·회고 완료, 선생님 코멘트·주간 리포트 있음 |
| student2@ieum.test | 학생 | 동의 완료, 활동 없는 주간 리포트 |
| student3@ieum.test | 학생 | 학부모 없음·동의 전 (잠금 화면 확인용) |
| parent1@ieum.test | 학부모 | student1과 연결, 동의 완료 |
| parent2@ieum.test | 학부모 | student2와 연결, 동의 완료 |

## 3. 폴더와 담당

| 폴더·파일 | 담당 | 하는 일 |
| --- | --- | --- |
| `app/(auth)`, `app/teacher`, `app/student`, `app/parent`, `components/` | 희찬 | 화면 |
| `app/api/`, `lib/api/`, `lib/supabase/`, `lib/utils/`, `docs/`, `CLAUDE.md` | 휘성 | 서버 API, 공통 설정, 배포, 명세서 |
| `lib/ai/`, `proxy.ts`, `supabase/cron.sql` | 문기 | AI 프롬프트·함수, 화면 이동, 예약 작업 실행 설정 |
| `lib/db/`, `types/`, `supabase/migrations/`, `supabase/seed.sql`, `scripts/` | 건호 | DB, 조회·저장 함수, 가짜 데이터 |

각 파일 맨 위 주석에 담당자와 할 일(`TODO(이름)`)이 적혀 있습니다. 자세한 설명은 [통일 명세서](./docs/architecture-spec.md) 4장 "폴더별 역할"을 봅니다.

## 4. 작업 흐름

1. `git pull` → 브랜치 만들기 `이니셜/기능ID-설명` (예: `hc/S3-05-hint-button`)
2. 자기 담당 폴더에서만 작업, `npm run dev`로 확인
3. `npm run lint`, `npm run build` 통과 확인
4. 커밋·PR 제목 `[기능ID] 한 일` → PR 템플릿 체크리스트를 채우고 팀원 1명이 확인한 뒤 **휘성이 합침** (Vercel 무료 요금제라 휘성이 아닌 사람이 합치면 배포가 막힐 수 있음). 확인한 팀원은 **Approve만 누르고 Merge 버튼은 누르지 않음**

## 5. 배포 (휘성·문기)

**배포 주소: https://ieum-wine.vercel.app** (main에 합쳐진 코드가 올라가는 실제 주소)

배포는 코드 파일이 아니라 Vercel과 Supabase 화면에서 하는 설정입니다. 처음 배포할 때는 [통일 명세서 11장 "배포 절차"](./docs/architecture-spec.md#배포-절차)의 8단계를 순서대로 합니다.

- Vercel에 저장소를 연결하고 환경 변수(`.env.example`의 변수, `AI_MOCK` 제외)를 넣습니다. main에 합쳐지면 자동으로 다시 배포됩니다. (휘성)
- 예약 작업은 Vercel Cron이 아니라 **Supabase pg_cron**이 돌립니다. 휘성이 Supabase Vault에 `app_url`(배포 주소)과 `cron_secret`(`CRON_SECRET`과 같은 값)을 넣은 뒤, 문기가 SQL Editor에서 `supabase/cron.sql`을 실행합니다.
- 내 컴퓨터에서는 예약 작업이 돌지 않습니다. 확인할 때는 직접 부릅니다.
  ```bash
  curl -H "Authorization: Bearer $CRON_SECRET" http://localhost:3000/api/cron/insights
  ```
