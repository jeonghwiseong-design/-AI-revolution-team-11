// AI 함수의 입력·출력 모양 (명세서 9장). 담당: 문기
// 학생 이름은 받지도 보내지도 않습니다. 기록이 필요하면 pseudonym_id만 씁니다.

export interface LessonContext {
  grade: string;
  topic: string;
  content?: string;
  points?: string[];
}

export interface ChatTurn {
  sender: "student" | "ai";
  content: string;
}

/** 문제 사진. 서버 API가 Storage에서 읽어 넘김 */
export interface ProblemImage {
  mediaType: string; // 예: 'image/jpeg'
  base64: string;
}

// AI-01 계획 질문
export interface PlanQuestionInput {
  topic: string;
  homework: string | null;
  homework_due: string | null;
  today: string;
}
export interface PlanQuestionOutput {
  question: string;
  options: string[]; // 2~3개
}

// AI-02 정리 대화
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

// AI-06 반 분석·수업 제안
export interface AnalyzeClassInput {
  topic: string;
  students: {
    pseudonym_id: string;
    summary: string | null;
    stuck_concepts: string[];
    hints_used_total: number;
    solutions_viewed: number;
    reflection: { execution: string; confused_points: string[]; confused_note: string | null; understanding: number } | null;
  }[];
}
export interface AnalyzeClassOutput {
  stuck_concepts: string[]; // 상위 3개
  suggestion: string;
}

// AI-07 주간 리포트
export interface WeeklyReportInput {
  pseudonym_id: string;
  stats: { plan_rate: number | null; review_count: number; avg_understanding: number | null };
  summaries: string[];
  reflections: { execution: string; confused_note: string | null; understanding: number }[];
}
export interface WeeklyReportOutput {
  ai_summary: string; // 3~5문장
}
