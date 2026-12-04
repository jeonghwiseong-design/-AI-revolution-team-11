"use client";

// 기록 보기 (읽기 전용). 담당: 희찬 (기능 명세서 4장 수업별 진행 상태, 아키텍처 명세서 4장)
// 화면은 "use client"로 만들고, 데이터는 lib/db 함수나 /api 주소로만 다룹니다.

import { useParams } from "next/navigation";
import ScreenPlaceholder from "@/components/ScreenPlaceholder";

export default function Page() {
  const params = useParams<{ lessonId: string }>();
  return (
    <ScreenPlaceholder
      code="S0"
      title="기록 보기 (읽기 전용)"
      params={params}
      features={[
        "완료·마감 상태의 수업에서 열림 (S0-02)",
        "그 수업의 내 계획, 복습 대화·문제 사진·힌트·풀이(끝내지 못하고 마감된 복습 포함), 회고를 읽기 전용으로 → getLessonHistory()",
        "복습 부분은 S4-05와 같은 부품(components/ReviewHistory.tsx)으로",
      ]}
    />
  );
}
