"use client";

// COM-01 회원가입·COM-04 반 참여. 담당: 희찬 (기능 명세서 COM-01·04·9장, 통일 명세서 6장 가입 처리·8장)
// 학생만 초대 코드를 필수로 받아 GET /api/classes/check로 먼저 확인한 뒤 signUp metadata에 포함합니다.
// 학부모는 초대 코드 없이 가입하며, 자녀 연결은 로그인 후 P1에서 진행합니다.

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import type { ApiResponse } from "@/lib/api/response";
import type { Role } from "@/types/database";

const ROLE_OPTIONS: { value: Role; label: string; description: string }[] = [
  { value: "student", label: "학생", description: "반 초대 코드 필요" },
  { value: "teacher", label: "선생님", description: "반·수업 관리" },
  { value: "parent", label: "학부모", description: "자녀 연결은 가입 후 진행" },
];

const MIN_PASSWORD_LENGTH = 8;

async function checkInviteCode(
  code: string,
): Promise<{ ok: true; className: string } | { ok: false; message: string }> {
  const normalized = code.trim().toUpperCase();
  if (!normalized) {
    return { ok: false, message: "초대 코드를 입력해 주세요" };
  }

  try {
    const res = await fetch(
      `/api/classes/check?invite_code=${encodeURIComponent(normalized)}`,
    );
    const body = (await res.json()) as ApiResponse<{ class_name: string }>;
    if (!res.ok || !body.ok) {
      return {
        ok: false,
        message: body.ok ? "없는 초대 코드예요" : body.error.message,
      };
    }
    return { ok: true, className: body.data.class_name };
  } catch {
    return { ok: false, message: "초대 코드를 확인하지 못했어요. 잠시 후 다시 시도해 주세요" };
  }
}

function toSignupErrorMessage(error: { code?: string; message?: string }): string {
  const raw = error.message ?? "";
  const lower = raw.toLowerCase();

  if (
    error.code === "user_already_exists" ||
    lower.includes("already registered") ||
    lower.includes("already exists")
  ) {
    return "이미 가입된 이메일이에요";
  }
  if (raw.includes("없는 초대 코드예요")) {
    return "없는 초대 코드예요";
  }
  if (lower.includes("password")) {
    return "비밀번호는 8자 이상으로 입력해 주세요";
  }
  return "회원가입을 하지 못했어요. 입력 내용을 확인하고 다시 시도해 주세요";
}

export default function SignupPage() {
  const router = useRouter();
  const [role, setRole] = useState<Role>("student");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [inviteCode, setInviteCode] = useState("");
  const [verifiedClass, setVerifiedClass] = useState<{
    code: string;
    name: string;
  } | null>(null);
  const [checkingCode, setCheckingCode] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  function handleRoleChange(nextRole: Role) {
    setRole(nextRole);
    setErrorMessage(null);
    if (nextRole !== "student") {
      setVerifiedClass(null);
    }
  }

  function handleInviteCodeChange(value: string) {
    const normalized = value.toUpperCase();
    setInviteCode(normalized);
    if (verifiedClass && verifiedClass.code !== normalized.trim()) {
      setVerifiedClass(null);
    }
  }

  async function handleCheckCode() {
    setErrorMessage(null);
    setCheckingCode(true);
    const result = await checkInviteCode(inviteCode);
    setCheckingCode(false);

    if (!result.ok) {
      setVerifiedClass(null);
      setErrorMessage(result.message);
      return;
    }

    setVerifiedClass({
      code: inviteCode.trim().toUpperCase(),
      name: result.className,
    });
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErrorMessage(null);

    const trimmedName = name.trim();
    const trimmedEmail = email.trim();
    const normalizedCode = inviteCode.trim().toUpperCase();

    if (!trimmedName) {
      setErrorMessage("이름을 입력해 주세요");
      return;
    }
    if (!trimmedEmail) {
      setErrorMessage("이메일을 입력해 주세요");
      return;
    }
    if ([...password].length < MIN_PASSWORD_LENGTH) {
      setErrorMessage("비밀번호는 8자 이상으로 입력해 주세요");
      return;
    }

    setSubmitting(true);
    try {
      // 학생은 가입 전 반드시 GET /api/classes/check로 초대 코드를 확인하고, 실패 시 가입을 진행하지 않음 (COM-04)
      if (role === "student") {
        const checkResult = await checkInviteCode(normalizedCode);
        if (!checkResult.ok) {
          setVerifiedClass(null);
          setErrorMessage(checkResult.message);
          return;
        }
        setVerifiedClass({ code: normalizedCode, name: checkResult.className });
      }

      const supabase = createClient();
      const metadata: { role: Role; name: string; invite_code?: string } = {
        role,
        name: trimmedName,
      };
      // 학생만 invite_code를 가입 metadata에 포함 (명세서 6장 가입 처리)
      if (role === "student") {
        metadata.invite_code = normalizedCode;
      }

      const { data, error } = await supabase.auth.signUp({
        email: trimmedEmail,
        password,
        options: { data: metadata },
      });

      if (error) {
        setErrorMessage(toSignupErrorMessage(error));
        return;
      }

      // Confirm email이 켜져 있는 환경에서도 중복 이메일이면 identities가 빈 배열로 반환됨
      if (data.user && (data.user.identities?.length ?? 0) === 0) {
        setErrorMessage("이미 가입된 이메일이에요");
        return;
      }

      // 가입 직후 세션이 생성되면 '/'로 보내 proxy.ts가 역할·동의 상태에 맞는 화면으로 안내 (COM-02)
      if (data.session) {
        router.replace("/");
        router.refresh();
        return;
      }

      router.replace("/login");
    } catch {
      setErrorMessage("회원가입 중 오류가 발생했어요. 잠시 후 다시 시도해 주세요");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-6 py-10">
      <div className="mb-8 text-center">
        <h1 className="text-2xl font-extrabold text-gray-900">이음 회원가입</h1>
        <p className="mt-1.5 text-sm text-gray-600">
          역할을 선택하고 계정을 만들어 주세요
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4 rounded-3xl bg-white p-6">
        <fieldset className="space-y-2">
          <legend className="text-sm font-medium text-gray-700">역할</legend>
          <div className="grid grid-cols-3 gap-2">
            {ROLE_OPTIONS.map((opt) => {
              const selected = role === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => handleRoleChange(opt.value)}
                  aria-pressed={selected}
                  className={`rounded-lg border px-2 py-2.5 text-center transition ${
                    selected
                      ? "border-blue-500 bg-blue-500 text-white"
                      : "border-transparent bg-gray-100 text-gray-800 hover:bg-gray-200"
                  }`}
                >
                  <span className="block text-sm font-semibold">
                    {opt.label}
                  </span>
                  <span
                    className={`mt-0.5 block text-[11px] ${
                      selected ? "text-blue-100" : "text-gray-600"
                    }`}
                  >
                    {opt.description}
                  </span>
                </button>
              );
            })}
          </div>
        </fieldset>

        <div>
          <label
            htmlFor="signup-name"
            className="mb-1.5 block text-sm font-medium text-gray-700"
          >
            이름
          </label>
          <input
            id="signup-name"
            type="text"
            autoComplete="name"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="이름 입력"
            className="w-full rounded-xl border border-transparent bg-gray-100 px-3 py-2.5 text-sm text-gray-900 outline-none focus:border-blue-500 focus:bg-white"
          />
        </div>

        <div>
          <label
            htmlFor="signup-email"
            className="mb-1.5 block text-sm font-medium text-gray-700"
          >
            이메일
          </label>
          <input
            id="signup-email"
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
            htmlFor="signup-password"
            className="mb-1.5 block text-sm font-medium text-gray-700"
          >
            비밀번호 (8자 이상)
          </label>
          <input
            id="signup-password"
            type="password"
            autoComplete="new-password"
            minLength={MIN_PASSWORD_LENGTH}
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="8자 이상 입력"
            className="w-full rounded-xl border border-transparent bg-gray-100 px-3 py-2.5 text-sm text-gray-900 outline-none focus:border-blue-500 focus:bg-white"
          />
        </div>

        {role === "student" && (
          <div>
            <label
              htmlFor="signup-invite-code"
              className="mb-1.5 block text-sm font-medium text-gray-700"
            >
              반 초대 코드
            </label>
            <div className="flex gap-2">
              <input
                id="signup-invite-code"
                type="text"
                required
                maxLength={6}
                value={inviteCode}
                onChange={(e) => handleInviteCodeChange(e.target.value)}
                placeholder="6자리 코드 (예: TESTAB)"
                className="flex-1 rounded-xl border border-transparent bg-gray-100 px-3 py-2.5 text-sm uppercase text-gray-900 outline-none focus:border-blue-500 focus:bg-white"
              />
              <button
                type="button"
                onClick={handleCheckCode}
                disabled={checkingCode || submitting}
                className="shrink-0 rounded-xl border border-transparent bg-gray-100 px-3 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {checkingCode ? "확인 중…" : "코드 확인"}
              </button>
            </div>
            {verifiedClass && (
              <p className="mt-1.5 text-xs font-medium text-emerald-700">
                확인된 반: {verifiedClass.name}
              </p>
            )}
          </div>
        )}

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
          {submitting ? "가입 중…" : "회원가입"}
        </button>
      </form>

      <p className="mt-6 text-center text-sm text-gray-600">
        이미 계정이 있나요?{" "}
        <Link href="/login" className="font-semibold text-blue-500 hover:underline">
          로그인
        </Link>
      </p>
    </main>
  );
}
