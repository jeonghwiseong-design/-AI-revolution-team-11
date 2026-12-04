"use client";

// S3 복습. 담당: 희찬 (기능 명세서 S3)
// 화면은 "use client"로 만들고, 데이터는 lib/db 함수나 /api 주소로만 다룹니다.

import { useParams } from "next/navigation";
import ScreenPlaceholder from "@/components/ScreenPlaceholder";

export default function Page() {
  const params = useParams<{ lessonId: string }>();
  return (
    <ScreenPlaceholder
      code="S3"
      title="복습"
      params={params}
      features={[
        "S3-01 날짜·수업 주제 (내용·강조 포인트는 안 보임)",
        "S3-02·03 들어오면 AI가 먼저 정리 질문, 학생 답변 → POST /api/ai/review ('AI' 표시)",
        "S3-04 막힌 문제 사진 올리기(jpg·png, 10MB 이하, 여러 개 가능) → createProblem()",
        "S3-05 단계별 힌트 (POST /api/ai/hint, 문제마다 최대 3단계)",
        "S3-06 그 문제의 힌트 3단계 후 '풀이 보기' (POST /api/ai/solution)",
        "S3-07 대화 저장·이어하기 → openReview()",
        "S3-08 '복습 끝내기' 버튼: 정리 질문에 한 번 이상 답하면 켜짐 → POST /api/review/end 후 홈(S0)",
        "S3-09 복습 대화 중 자유 질문 (POST /api/ai/review)",
      ]}
    />
  );
}
