"use client";

// S2 계획 세우기. 담당: 희찬 (기능 명세서 S2)
// 화면은 "use client"로 만들고, 데이터는 lib/db 함수나 /api 주소로만 다룹니다.

import { useParams } from "next/navigation";
import ScreenPlaceholder from "@/components/ScreenPlaceholder";

export default function Page() {
  const params = useParams<{ lessonId: string }>();
  return (
    <ScreenPlaceholder
      code="S2"
      title="계획 세우기"
      params={params}
      features={[
        "S2-01 날짜·수업 주제, 숙제 범위, 마감까지 남은 날짜",
        "S2-02 AI 계획 질문 (POST /api/ai/plan)",
        "S2-03 계획 확정 → savePlans()",
        "S2-04 '복습하러 가기' 버튼 (→ S3)",
      ]}
    />
  );
}
