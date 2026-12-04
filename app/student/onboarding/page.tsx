"use client";

// S1 첫 실행·동의. 담당: 희찬 (기능 명세서 S1)
// 화면은 "use client"로 만들고, 데이터는 lib/db 함수나 /api 주소로만 다룹니다.

import ScreenPlaceholder from "@/components/ScreenPlaceholder";

export default function Page() {
  return (
    <ScreenPlaceholder
      code="S1"
      title="첫 실행·동의"
      features={[
        "S1-01 AI 사용 고지",
        "S1-02 서비스 이용 동의, 보호자 리포트 제공 동의(둘 다 체크해야 진행) → POST /api/consents",
        "S1-03 학부모 동의 대기: 학부모 연결 코드 표시, S0·S2~S4 모두 잠금",
      ]}
    />
  );
}
