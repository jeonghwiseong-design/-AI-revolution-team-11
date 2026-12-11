"use client";

// COM-01 로그인. 담당: 희찬 (기능 명세서 COM-01·02·9장, 통일 명세서 10장)
// 이메일 인증·비밀번호 찾기는 만들지 않으며, 로그인 직후 '/'로 보내면 proxy.ts가 역할·동의 상태별 화면으로 안내합니다.

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

function toLoginErrorMessage(error: { code?: string; message?: string }): string {
  const msg = error.message?.toLowerCase() ?? "";
  if (
    error.code === "invalid_credentials" ||
    msg.includes("invalid login credentials")
  ) {
    return "이메일 또는 비밀번호가 맞지 않아요";
  }
  return "로그인하지 못했어요. 잠시 후 다시 시도해 주세요";
}

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErrorMessage(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      setErrorMessage("이메일을 입력해 주세요");
      return;
    }
    if (!password) {
      setErrorMessage("비밀번호를 입력해 주세요");
      return;
    }

    setSubmitting(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.signInWithPassword({
        email: trimmedEmail,
        password,
      });

      if (error) {
        setErrorMessage(toLoginErrorMessage(error));
        return;
      }

      // 로그인 직후 '/'로 보내면 proxy.ts가 역할·동의 상태에 맞는 화면으로 이동시킴 (COM-02)
      router.replace("/");
      router.refresh();
    } catch {
      setErrorMessage("로그인 중 오류가 발생했어요. 잠시 후 다시 시도해 주세요");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-6 py-10">
      <div className="mb-8 text-center">
        <h1 className="text-2xl font-extrabold text-gray-900">이음 로그인</h1>
        <p className="mt-1.5 text-sm text-gray-600">
          학원 수업과 복습을 이어주는 AI 학습코치
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4 rounded-3xl bg-white p-6">
        <div>
          <label
            htmlFor="login-email"
            className="mb-1.5 block text-sm font-medium text-gray-700"
          >
            이메일
          </label>
          <input
            id="login-email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="example@email.com"
            className="w-full rounded-xl border border-transparent bg-gray-100 px-3 py-2.5 text-sm text-gray-900 outline-none focus:border-blue-500 focus:bg-white"
          />
        </div>

        <div>
          <label
            htmlFor="login-password"
            className="mb-1.5 block text-sm font-medium text-gray-700"
          >
            비밀번호
          </label>
          <input
            id="login-password"
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="비밀번호 입력"
            className="w-full rounded-xl border border-transparent bg-gray-100 px-3 py-2.5 text-sm text-gray-900 outline-none focus:border-blue-500 focus:bg-white"
          />
        </div>

        {errorMessage && (
          <p
            role="alert"
            className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
          >
            {errorMessage}
          </p>
        )}

        <button
          type="submit"
          disabled={submitting}
          className="w-full rounded-xl bg-blue-500 px-4 py-3.5 text-sm font-semibold text-white transition hover:bg-blue-600 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {submitting ? "로그인 중…" : "로그인"}
        </button>
      </form>

      <p className="mt-6 text-center text-sm text-gray-600">
        아직 계정이 없나요?{" "}
        <Link href="/signup" className="font-semibold text-blue-500 hover:underline">
          회원가입
        </Link>
      </p>
    </main>
  );
}
