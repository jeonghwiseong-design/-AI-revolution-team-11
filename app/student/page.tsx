"use client";

// S0 학생 홈 (1주 달력). 담당: 희찬 (기능 명세서 S0)
// 화면은 "use client"로 만들고, 데이터는 lib/db 함수나 /api 주소로만 다룹니다.

import ScreenPlaceholder from "@/components/ScreenPlaceholder";

export default function Page() {
  return (
    <ScreenPlaceholder
      code="S0"
      title="학생 홈 (1주 달력)"
      features={[
        "S0-01 1주 달력, 날짜마다 내 수업(주제·시간, 기록 전이면 반 이름), 앞뒤 주 이동",
        "S0-02 수업을 누르면 S2로. 끝나지 않았거나 기록 전인 수업은 잠금 표시",
      ]}
    />
  );
}
