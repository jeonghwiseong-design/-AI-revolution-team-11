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
        "P2-01 주간 요약: 계획 실행률, 복습 횟수, 평균 이해도(값 없으면 '–') + AI 3~5문장 요약('AI·참고용') + 그 아래 선생님 코멘트를 수업 날짜별 원문으로 (AI 표시 없음) → getWeeklyReports()",
        "P2-02 지난 리포트 목록",
        "P2-03 기록이 없을 때: has_activity가 false면 '이번 주 기록이 없어요', 리포트가 하나도 없으면 '첫 리포트는 이번 주 일요일 21:00에 만들어져요'",
      ]}
    />
  );
}
