// 첫 화면. 로그인한 사람은 proxy.ts가 역할별 홈으로 보냅니다.
import Link from "next/link";

export default function Home() {
  return (
    <main className="mx-auto flex max-w-md flex-col items-center gap-4 p-10 text-center">
      <h1 className="text-3xl font-bold">이음</h1>
      <p className="text-gray-600">학원 수업을 학생의 복습 습관으로 이어주는 AI 학습코치</p>
      <div className="flex gap-3">
        <Link href="/login" className="rounded bg-black px-4 py-2 text-white">로그인</Link>
        <Link href="/signup" className="rounded border px-4 py-2">회원가입</Link>
      </div>
    </main>
  );
}
