"use client";

// T3 반 관리. 담당: 희찬 (기능 명세서 T3)
// 화면은 "use client"로 만들고, 데이터는 lib/db 함수나 /api 주소로만 다룹니다.

import ScreenPlaceholder from "@/components/ScreenPlaceholder";

export default function Page() {
  return (
    <ScreenPlaceholder
      code="T3"
      title="반 관리"
      features={[
        "T3-01 상단 '반 만들기' 버튼: 반 이름, 수업 요일·시간 → POST /api/classes (학년은 고2 고정이라 입력 없음)",
        "T3-02 반 목록과 초대 코드(복사 버튼)",
        "T3-03 반을 누르면 학생 목록",
      ]}
    />
  );
}
