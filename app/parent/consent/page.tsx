"use client";

// P1 자녀 연결·법정대리인 동의. 담당: 희찬 (기능 명세서 P1)
// 화면은 "use client"로 만들고, 데이터는 lib/db 함수나 /api 주소로만 다룹니다.

import ScreenPlaceholder from "@/components/ScreenPlaceholder";

export default function Page() {
  return (
    <ScreenPlaceholder
      code="P1"
      title="자녀 연결·법정대리인 동의"
      features={[
        "P1-01 로그인 후 자녀 연결 코드 입력 → POST /api/parent-links (학부모 1명–자녀 1명)",
        "P1-02 개인정보 처리 동의 + 국외 이전(AI API) 고지 → POST /api/consents (완료 시 자녀 잠금 해제)",
        "P1-03 AI 개선 활용 동의 (선택, 체크하지 않아도 진행)",
      ]}
    />
  );
}
