"use client";

// P2 주간 리포트 (학부모 홈). 담당: 희찬 (기능 명세서 P2)
// 화면은 "use client"로 만들고, 데이터는 lib/db 함수나 /api 주소로만 다룹니다.

import ScreenPlaceholder from "@/components/ScreenPlaceholder";

export default function Page() {
  return (
    <ScreenPlaceholder
      code="P2"
      title="주간 리포트 (학부모 홈)"
      features={[
        "P2-01 주간 요약 (계획 실행률, 복습 횟수, 평균 이해도)",
        "P2-02 막힌 곳과 해결 과정 ('AI·참고용' 표시)",
        "P2-03 지난 리포트 목록",
      ]}
    />
  );
}
