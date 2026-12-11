// 첫 화면. 로그인한 사람은 proxy.ts가 역할별 홈으로 보냅니다.
import Link from "next/link";

export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col px-6 pb-8 pt-24">
      <h1 className="text-4xl font-extrabold tracking-tight text-blue-500">이음</h1>
      <p className="mt-3 text-xl font-bold leading-snug text-gray-900">
        학원 수업을 학생의 복습 습관으로
        <br />
        이어주는 AI 학습코치
      </p>

      <div className="flex-1" />

      <div className="space-y-2.5">
        <Link
          href="/login"
          className="block rounded-xl bg-blue-500 px-4 py-3.5 text-center text-base font-semibold text-white transition hover:bg-blue-600"
        >
          로그인
        </Link>
        <Link
          href="/signup"
          className="block rounded-xl bg-white px-4 py-3.5 text-center text-base font-semibold text-gray-800 transition hover:bg-gray-50"
        >
          회원가입
        </Link>
      </div>
    </main>
  );
}
