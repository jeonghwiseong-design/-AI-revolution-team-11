// AI 표시 (COM-06, 아키텍처 명세서 4장 화면 공통 규칙). 담당: 희찬
// 'AI': S2 선택지, S3 대화·힌트·풀이 / 'AI·참고용': T2-02, T2-04, P2-01 AI 요약
// 선생님 코멘트에는 붙이지 않습니다.

interface Props {
  variant?: "ai" | "reference";
}

export default function AiBadge({ variant = "ai" }: Props) {
  return (
    <span className="inline-block rounded bg-violet-100 px-1.5 py-0.5 text-xs font-semibold text-violet-700">
      {variant === "ai" ? "AI" : "AI·참고용"}
    </span>
  );
}
