"use client";

// T1 수업 기록 입력. 담당: 희찬 (기능 명세서 T1)
// 화면은 "use client"로 만들고, 데이터는 lib/db 함수나 /api 주소로만 다룹니다.

import { useParams } from "next/navigation";
import ScreenPlaceholder from "@/components/ScreenPlaceholder";

export default function Page() {
  const params = useParams<{ classId: string; date: string }>();
  return (
    <ScreenPlaceholder
      code="T1"
      title="수업 기록 입력"
      params={params}
      features={[
        "T1-01 고른 수업의 반·날짜·시간 표시",
        "T1-02 수업 주제 한 줄(필수, 최대 40자, 학생에게 보임), 수업 내용 2~3줄(최대 300자, 비워도 됨)",
        "T1-03 숙제 범위(교재명·쪽수) 또는 '숙제 없음' 중 하나 필수. 마감일은 입력하지 않음(다음 수업 날로 자동)",
        "T1-04 강조 포인트 태그 1~3개 필수, 태그마다 최대 20자",
        "T1-05 이미 기록한 수업은 수정 상태로 열림 → getLessonRecord(), saveLessonRecord()",
      ]}
    />
  );
}
