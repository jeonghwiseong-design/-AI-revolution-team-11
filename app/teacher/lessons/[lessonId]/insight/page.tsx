"use client";

// T2 반 학습 현황. 담당: 희찬 (기능 명세서 T2)
// 화면은 "use client"로 만들고, 데이터는 lib/db 함수나 /api 주소로만 다룹니다.

import { useParams } from "next/navigation";
import ScreenPlaceholder from "@/components/ScreenPlaceholder";

export default function Page() {
  const params = useParams<{ lessonId: string }>();
  return (
    <ScreenPlaceholder
      code="T2"
      title="반 학습 현황"
      params={params}
      features={[
        "데이터: getInsight() — 대상 학생만 (늦게 가입한 학생, 학부모 동의 전 학생 제외)",
        "T2-01 수업 요약: 계획 실행률, 복습 참여 학생 수 / 대상 학생 수, 평균 이해도 (값 없으면 '–')",
        "T2-02 많이 막힌 개념 상위 3개 ('AI·참고용'). has_activity가 false면 '아직 학생 기록이 없어요'",
        "T2-03 학생별 현황표. 학생을 누르면 팝업으로 계획·회고 내용 → getStudentLessonDetail()",
        "T2-04 다음 수업 제안 ('AI·참고용')",
        "T2-05 학생별 선생님 코멘트(최대 300자) → saveTeacherComment()",
      ]}
    />
  );
}
