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
        "S0-01 1주 달력(월요일 시작), 날짜마다 내 수업(주제·시간, 기록 전이면 반 이름)과 진행 상태, 회고 남음이면 회고 마감 시각 → getStudentCalendar()",
        "S0-02 수업을 누르면 status에 따라 이동: plan→S2, review→S3, reflect→S4, done·closed→기록 보기(history), locked→열리지 않음",
        "기록 전 수업은 '선생님이 아직 수업 기록을 쓰지 않았어요', 기록 없이 마감된 수업은 '마감' 표시만",
      ]}
    />
  );
}
