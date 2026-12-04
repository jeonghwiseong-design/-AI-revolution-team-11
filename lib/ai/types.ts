// AI 함수의 입력·출력 모양 (명세서 9장). 담당: 문기
// 학생 이름은 받지도 보내지도 않습니다. 기록이 필요하면 pseudonym_id만 씁니다.
// 과목·학년은 lib/ai/config.ts의 SUBJECT·GRADE 상수를 프롬프트에 넣습니다.

/** 수업 기록 전체 (기능 명세서 6장 "수업 기록 전체") */
export interface LessonContext {
  topic: string;
  content: string | null;
  homework: string | null;
  homework_due: string | null;
  points: string[];
}

export interface ChatTurn {
  sender: "student" | "ai";
  content: string;
}

/** 문제 사진. 서버 API가 Storage에서 읽어 넘김 (jpg·png) */
export interface ProblemImage {
  mediaType: "image/jpeg" | "image/png";
  base64: string;
}

// AI-01 계획 질문
export interface PlanQuestionInput {
  lesson: LessonContext;
  /** 오늘 (한국 날짜) */
  today: string;
  /** 계획 기간 (lib/utils/time.ts getPlanPeriod) */
  plan_from: string;
  plan_to: string;
}
export interface PlanOption {
  /** 화면에 보일 선택지 한 줄 (예: "오늘 절반, 내일 절반") */
  label: string;
  /** 이 선택지를 고르면 저장할 날짜별 할 일. plan_date는 plan_from~plan_to 안 */
  tasks: { plan_date: string; task: string }[];
}
export interface PlanQuestionOutput {
  question: string;
  /** 2~3개 */
  options: PlanOption[];
}

// AI-02 정리 대화·자유 질문 (S3-02·03·09)
export interface ReviewReplyInput {
  lesson: LessonContext;
  history: ChatTurn[];
  /** 비어 있으면 AI의 첫 질문("오늘 뭘 배웠어?")을 만듦 */
  message?: string;
}
export interface ReviewReplyOutput {
  reply: string;
}

// AI-03 단계별 힌트
export interface NextHintInput {
  lesson: LessonContext;
  image: ProblemImage;
  level: 1 | 2 | 3;
  previous_hints: string[];
}
export interface NextHintOutput {
  hint: string;
}

// AI-04 풀이 보기
export interface FullSolutionInput {
  lesson: LessonContext;
  image: ProblemImage;
  previous_hints: string[];
}
export interface FullSolutionOutput {
  solution: string;
}

// AI-05 복습 요약
export interface SummarizeReviewInput {
  topic: string;
  messages: ChatTurn[];
  problems: { hints_used: number; solution_viewed: boolean }[];
}
export interface SummarizeReviewOutput {
  summary: string;
  stuck_concepts: string[];
}

// AI-06 반 분석·수업 제안 (대상 학생만)
export interface AnalyzeClassInput {
  topic: string;
  points: string[];
  students: {
    pseudonym_id: string;
    summary: string | null;
    stuck_concepts: string[];
    hints_used_total: number;
    solutions_viewed: number;
    reflection: {
      execution: "done" | "half" | "none" | null;
      confused_points: string[];
      confused_note: string | null;
      understanding: number;
    } | null;
  }[];
}
export interface AnalyzeClassOutput {
  /** 3개 이하 */
  stuck_concepts: string[];
  suggestion: string;
}

// AI-07 주간 리포트 (리포트 기간: 지난주 일요일 21:00 ~ 이번 주 일요일 21:00)
export interface WeeklyReportInput {
  pseudonym_id: string;
  stats: { plan_rate: number | null; review_count: number; avg_understanding: number | null };
  plans: { plan_date: string; task: string }[];
  /** 끝낸 복습의 요약만 */
  summaries: string[];
  reflections: { execution: "done" | "half" | "none" | null; confused_note: string | null; understanding: number }[];
}
export interface WeeklyReportOutput {
  /** 3~5문장. 학생은 '자녀'라고 부름 */
  ai_summary: string;
}
