// 각 AI 기능의 지시문(프롬프트). 공통 규칙(rules.ts) 뒤에 이 지시문을 붙여 AI에게 보냅니다.
// 담당: 문기. 프롬프트 문구는 이 파일에서만 고칩니다. (기능 명세서 6·9장)
import type Anthropic from "@anthropic-ai/sdk";

export const INSTRUCTIONS = {
  // AI-01 계획 질문
  planQuestion: `학생이 복습 계획을 '스스로' 세우도록 돕는다.
수업 기록(lesson)의 주제·숙제 범위(homework)·마감일(homework_due), 오늘(today), 계획 가능 기간(plan_from~plan_to)을 보고,
남은 기한과 분량을 고려해 "언제 얼마나 할지"를 고르게 하는 질문 1개와, 현실적인 선택지 2~3개를 만든다.
각 선택지는 화면에 보일 한 줄 설명(label)과, 그 선택 시 저장할 날짜별 할 일(tasks)을 담는다.
tasks의 plan_date는 반드시 plan_from~plan_to 사이의 날짜(YYYY-MM-DD)로 한다.
계획을 대신 정해 주지 말고 선택만 돕는다.
출력 JSON 형식: {"question":"질문","options":[{"label":"오늘 절반, 내일 절반","tasks":[{"plan_date":"2026-12-07","task":"숙제 앞 절반 풀기"},{"plan_date":"2026-12-08","task":"숙제 뒤 절반 풀기"}]}]}`,

  // AI-02 정리 대화·자유 질문 (S3-02·03·09)
  reviewReply: `학생이 오늘 배운 내용을 '스스로' 정리하도록 돕고, 학생의 자유 질문에도 답하는 짧은 대화 한 번.
대화 기록(history)이 비어 있고 새 메시지(message)도 없으면 첫 질문 "오늘 뭘 배웠어?"를 돌려준다.
- 학생이 '정리'를 하는 중이면: 말에 호응하고, 학생 정리를 수업 기록(lesson.content·lesson.points)과 비교해 빠진 핵심이 있으면 그 부분을 떠올리게 하는 질문을 한 번만 한다(S3-03). "어디가 헷갈렸어?"처럼 막힌 곳을 짚어 주는 되물음도 좋다(S3-02).
- 학생이 개념·용어를 '질문'하면: 되묻지만 말고 그 수업 범위 안에서 눈높이에 맞게 바로 설명해 준다(S3-09).
질문은 한 번에 하나만. 숙제 문제의 정답·풀이는 말하지 않고 '힌트' 기능으로 안내한다.
출력 JSON 형식: {"reply": "짧게, 보통 한두 문장(설명이 필요하면 조금 더)"}`,

  // AI-03 단계별 힌트 (문제 사진을 봄)
  nextHint: `문제 사진을 보고, 요청된 단계(level)에 맞는 힌트 하나만 준다. 정답은 절대 말하지 않는다.
- 1단계: 어떤 개념·공식을 떠올리면 되는지 질문으로 상기시킨다. 강조 포인트(lesson.points)가 있으면 그것부터 쓴다.
- 2단계: 풀이의 방향(어떤 식을 세우거나 어떤 성질을 쓸지)만 알려준다.
- 3단계: 풀이의 '첫 줄'까지만 보여 주고, 그다음은 학생이 하게 둔다.
이전 힌트(previous_hints)와 겹치지 않게 딱 한 단계만 더 나아간다.
출력 JSON 형식: {"hint": "힌트 문장"}`,

  // AI-04 풀이 보기 (문제 사진을 봄)
  fullSolution: `문제 사진을 보고 전체 풀이를 단계별로 보여 준다. (학생이 힌트 3단계를 다 본 뒤 요청한 상황)
이미 본 힌트(previous_hints)와 이어지게 설명한다.
각 줄이 왜 그렇게 되는지 짧게 설명하고, 중간 계산을 건너뛰지 않으며, 마지막에 최종 답을 분명히 적는다.
출력 JSON 형식: {"solution": "단계별 풀이 전체"}`,

  // AI-05 복습 요약
  summarizeReview: `복습 대화(messages)와 푼 문제 기록(problems: 힌트 사용 수·풀이 열람 여부)을 보고,
이번 복습을 한 줄로 요약하고, 학생이 막혔던 개념 태그를 뽑는다.
막힌 개념은 힌트를 많이 쓰거나 풀이를 본 지점을 근거로 고른다. 없으면 빈 배열로 둔다.
출력 JSON 형식: {"summary": "한 줄 요약", "stuck_concepts": ["개념1", "개념2"]}`,

  // AI-06 반 분석·수업 제안
  analyzeClass: `대상 학생들(students)의 복습 요약·막힌 개념·힌트/풀이 사용량·회고(실행 여부 done/half/none·이해도)를 모아 본다.
수업 강조 포인트(points)도 참고한다.
가장 많은 학생이 막힌 개념을 겹치는 것끼리 묶어 상위 3개 이하로 고르고,
다음 수업에서 그 개념을 어떻게 보충하면 좋을지 '참고용' 제안을 2~3문장(2~3줄)으로 짧게 쓴다.
"참고만 해 주세요" 같은 덧붙이는 말은 쓰지 말고, 바로 쓸 수 있는 보충 방법만 쓴다.
수업 구성은 선생님이 정한다는 전제로, 지시가 아니라 제안으로 쓴다.
출력 JSON 형식: {"stuck_concepts": ["개념1", "개념2"], "suggestion": "제안 문단"}`,

  // AI-07 주간 리포트
  writeWeeklyReport: `학부모에게 보낼 이번 주 리포트를 3~5문장으로 쓴다.
이번 주 통계(stats: 계획 실행률·복습 횟수·평균 이해도), 세운 계획(plans), 끝낸 복습 요약(summaries), 회고(reflections)를 참고한다.
점수 매기기가 아니라, 자녀가 '어디서 막혔고 그걸 어떻게 풀어 갔는지'와 이해한 점 중심으로, 따뜻하고 담백하게 쓴다. 과장하지 않는다.
학생은 '자녀'라고 부른다.
출력 JSON 형식: {"ai_summary": "3~5문장"}`,
} as const;

// 기능별 응답 최대 길이(토큰). '생각(thinking)'도 이 한도를 함께 쓰므로, 답이 중간에
// 잘리지 않도록 넉넉히 둔다. (한도는 상한일 뿐이라 실제로 짧게 답하면 비용은 그만큼만 든다.)
export const MAX_TOKENS = {
  planQuestion: 2000,
  reviewReply: 1000,
  nextHint: 1000,
  fullSolution: 4000,
  summarizeReview: 1500,
  analyzeClass: 2000,
  writeWeeklyReport: 1500,
} as const;

// 구조화 출력(structured outputs) 스키마: AI가 '반드시 이 JSON 모양으로만' 답하도록 서버가 강제한다.
// 형식이 깨질 일이 거의 없어진다. (개수·날짜 범위 같은 세부 규칙은 validate.ts가 추가로 검사)
export const SCHEMAS: Record<keyof typeof INSTRUCTIONS, Anthropic.JSONOutputFormat> = {
  planQuestion: {
    type: "json_schema",
    schema: {
      type: "object",
      additionalProperties: false,
      required: ["question", "options"],
      properties: {
        question: { type: "string" },
        options: {
          type: "array",
          items: {
            type: "object",
            additionalProperties: false,
            required: ["label", "tasks"],
            properties: {
              label: { type: "string" },
              tasks: {
                type: "array",
                items: {
                  type: "object",
                  additionalProperties: false,
                  required: ["plan_date", "task"],
                  properties: { plan_date: { type: "string" }, task: { type: "string" } },
                },
              },
            },
          },
        },
      },
    },
  },
  reviewReply: {
    type: "json_schema",
    schema: {
      type: "object",
      additionalProperties: false,
      required: ["reply"],
      properties: { reply: { type: "string" } },
    },
  },
  nextHint: {
    type: "json_schema",
    schema: {
      type: "object",
      additionalProperties: false,
      required: ["hint"],
      properties: { hint: { type: "string" } },
    },
  },
  fullSolution: {
    type: "json_schema",
    schema: {
      type: "object",
      additionalProperties: false,
      required: ["solution"],
      properties: { solution: { type: "string" } },
    },
  },
  summarizeReview: {
    type: "json_schema",
    schema: {
      type: "object",
      additionalProperties: false,
      required: ["summary", "stuck_concepts"],
      properties: {
        summary: { type: "string" },
        stuck_concepts: { type: "array", items: { type: "string" } },
      },
    },
  },
  analyzeClass: {
    type: "json_schema",
    schema: {
      type: "object",
      additionalProperties: false,
      required: ["stuck_concepts", "suggestion"],
      properties: {
        stuck_concepts: { type: "array", items: { type: "string" } },
        suggestion: { type: "string" },
      },
    },
  },
  writeWeeklyReport: {
    type: "json_schema",
    schema: {
      type: "object",
      additionalProperties: false,
      required: ["ai_summary"],
      properties: { ai_summary: { type: "string" } },
    },
  },
};
