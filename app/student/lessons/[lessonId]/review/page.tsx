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
        "S3-02·03 스스로 정리 대화 (POST /api/ai/review)",
        "S3-04 막힌 문제 사진 올리기 → createProblem()",
        "S3-05 단계별 힌트 (POST /api/ai/hint, 최대 3단계)",
        "S3-06 힌트 3단계 후 '풀이 보기' (POST /api/ai/solution)",
        "S3-07 대화 저장·이어하기 → openReview()",
        "S3-08 '회고하러 가기' 버튼 (POST /api/review/end → S4)",
      ]}
    />
  );
}
