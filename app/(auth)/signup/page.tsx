"use client";

// COM-01 회원가입. 담당: 희찬 (기능 명세서 COM-01)
// 화면은 "use client"로 만들고, 데이터는 lib/db 함수나 /api 주소로만 다룹니다.

import ScreenPlaceholder from "@/components/ScreenPlaceholder";

export default function Page() {
  return (
    <ScreenPlaceholder
      code="COM-01"
      title="회원가입"
      features={[
        "역할(선생님/학생/학부모)과 이름, 이메일 + 비밀번호(8자 이상) 입력",
        "학생: 초대 코드 필수. 먼저 GET /api/classes/check로 확인하고, 없는 코드면 오류를 띄우고 가입하지 않음 (COM-04)",
        "계정 만들기: supabase.auth.signUp({ options: { data: { role, name, invite_code } } }) — 학생은 가입 트리거가 반 참여까지 처리 (명세서 6장)",
        "학부모는 초대 코드 없이 가입하고, 로그인 후 P1에서 연결 코드를 넣음",
      ]}
    />
  );
}
