"use client";

// S4 회고. 담당: 희찬 (기능 명세서 S4)
// 화면은 "use client"로 만들고, 데이터는 lib/db 함수나 /api 주소로만 다룹니다.

import { useParams } from "next/navigation";
import ScreenPlaceholder from "@/components/ScreenPlaceholder";

export default function Page() {
  const params = useParams<{ lessonId: string }>();
  return (
    <ScreenPlaceholder
      code="S4"
      title="회고"
      params={params}
      features={[
        "S4-01 계획 실행 정도: 다 함 / 절반 / 못 함 ('숙제 없음' 수업은 이 항목 없음)",
        "S4-02 헷갈린 곳: 강조 포인트 태그 여러 개 또는 '없음'(getReflectionPoints) + 짧은 글(선택, 최대 100자)",
        "S4-03 이해도 1~5",
        "S4-04 '회고 저장' → saveReflection() 후 홈(S0). 저장한 회고는 수정 불가",
        "S4-05 위쪽 '복습 대화 보기' 버튼 → getLessonHistory()의 복습 부분을 팝업으로 (components/ReviewHistory.tsx)",
      ]}
    />
  );
}
