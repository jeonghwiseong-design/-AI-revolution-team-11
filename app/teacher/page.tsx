"use client";

// T0 선생님 홈 (2주 달력). 담당: 희찬 (기능 명세서 T0)
// 화면은 "use client"로 만들고, 데이터는 lib/db 함수나 /api 주소로만 다룹니다.

import ScreenPlaceholder from "@/components/ScreenPlaceholder";

export default function Page() {
  return (
    <ScreenPlaceholder
      code="T0"
      title="선생님 홈 (2주 달력)"
      features={[
        "T0-01 2주 달력(이번 주와 다음 주, 월요일 시작), 날짜마다 수업(반 이름·시간), 앞뒤 2주 이동 → getTeacherCalendar()",
        "T0-02 수업을 누르면 '수업 기록하기'(→ T1), '반 학습 현황'(→ T2) 버튼",
        "T0-03 수업 상태별 버튼: 끝나야 기록 버튼, has_insight가 true여야 반 학습 현황 버튼 (기능 명세서 T0-03 표)",
        "T0-04 화면 하단 '반 관리' 버튼 (→ T3)",
      ]}
    />
  );
}
