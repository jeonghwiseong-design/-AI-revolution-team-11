// 뼈대 단계 전용 화면 표시. 각 화면을 실제로 만들면 이 부품 대신 화면 내용을 넣습니다. 담당: 희찬

interface Props {
  code: string;
  title: string;
  features: string[];
  /** 주소에 들어 있는 값 (예: lessonId) */
  params?: Record<string, string | string[] | undefined>;
}

export default function ScreenPlaceholder({ code, title, features, params }: Props) {
  return (
    <section className="mx-auto w-full max-w-2xl p-6">
      <p className="text-sm text-gray-500">{code}</p>
      <h1 className="mb-4 text-2xl font-bold">{title}</h1>
      {params && Object.keys(params).length > 0 && (
        <p className="mb-4 rounded bg-gray-100 p-2 font-mono text-sm text-gray-700">
          {Object.entries(params)
            .map(([k, v]) => `${k}: ${String(v)}`)
            .join(" · ")}
        </p>
      )}
      <p className="mb-2 text-sm font-semibold">만들 기능 (기능 명세서)</p>
      <ul className="list-disc space-y-1 pl-5 text-sm">
        {features.map((f) => (
          <li key={f}>{f}</li>
        ))}
      </ul>
    </section>
  );
}
