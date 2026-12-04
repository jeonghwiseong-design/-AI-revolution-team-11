"use client";

// COM-01 로그인. 담당: 희찬 (기능 명세서 COM-01)
// 화면은 "use client"로 만들고, 데이터는 lib/db 함수나 /api 주소로만 다룹니다.

import ScreenPlaceholder from "@/components/ScreenPlaceholder";

export default function Page() {
  return (
    <ScreenPlaceholder
      code="COM-01"
      title="로그인"
      features={[
        "이메일 + 비밀번호 로그인",
        "로그인 직후 / 로 보내면 proxy.ts가 역할·동의 상태에 맞는 화면으로 보냄 (COM-02, 명세서 10장 이동 규칙)",
      ]}
    />
  );
}
