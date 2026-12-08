"use client";

// S1 첫 실행·동의·동의 대기. 담당: 희찬 (기능 명세서 S1-01~03, COM-02·05, 통일 명세서 4장·8장·10장)
// 데이터는 @/lib/db(getMyProfile, getConsentStatus)와 POST /api/consents만 사용합니다.

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { getConsentStatus, getMyProfile } from "@/lib/db";
import type { ApiResponse } from "@/lib/api/response";
import type { Profile } from "@/types/database";

type Step = "loading" | "notice" | "consent" | "waiting";

export default function StudentOnboardingPage() {
  const router = useRouter();
  const [step, setStep] = useState<Step>("loading");
  const [profile, setProfile] = useState<Profile | null>(null);
  const [serviceAgreed, setServiceAgreed] = useState(false);
  const [parentReportAgreed, setParentReportAgreed] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [checking, setChecking] = useState(false);
  const [copied, setCopied] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    async function load() {
      try {
        const myProfile = await getMyProfile();
        const status = await getConsentStatus(myProfile.id);
        if (!active) return;

        setProfile(myProfile);
        if (status.unlocked) {
          // 학부모 동의까지 완료된 상태면 학생 홈(S0)으로 이동 (COM-02)
          router.replace("/student");
          router.refresh();
          return;
        }
        // 본인 동의를 이미 마쳤으면 S1-03 대기 화면으로, 아니면 S1-01 AI 사용 고지부터 시작
        setStep(status.student_done ? "waiting" : "notice");
      } catch (e) {
        if (!active) return;
        setErrorMessage(
          e instanceof Error ? e.message : "동의 상태를 불러오지 못했어요",
        );
        setStep("notice");
      }
    }

    load();
    return () => {
      active = false;
    };
  }, [router]);

  async function handleConsentSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErrorMessage(null);
    setInfoMessage(null);

    if (!profile) {
      setErrorMessage("학생 정보를 불러오지 못했어요. 다시 시도해 주세요");
      return;
    }
    if (!serviceAgreed || !parentReportAgreed) {
      setErrorMessage(
        "서비스 이용 동의와 보호자 리포트 제공 동의에 모두 체크해 주세요",
      );
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/consents", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          student_id: profile.id,
          items: [
            { type: "ai_notice", agreed: true },
            { type: "service", agreed: true },
            { type: "parent_report", agreed: true },
          ],
        }),
      });
      const body = (await res.json()) as ApiResponse<{ unlocked: boolean }>;
      if (!res.ok || !body.ok) {
        setErrorMessage(
          body.ok ? "동의를 저장하지 못했어요" : body.error.message,
        );
        return;
      }

      if (body.data.unlocked) {
        router.replace("/student");
        router.refresh();
        return;
      }

      setStep("waiting");
    } catch {
      setErrorMessage("동의를 저장하지 못했어요. 잠시 후 다시 시도해 주세요");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCheckUnlocked() {
    if (!profile) return;
    setErrorMessage(null);
    setInfoMessage(null);
    setChecking(true);

    try {
      const status = await getConsentStatus(profile.id);
      if (status.unlocked) {
        router.replace("/student");
        router.refresh();
        return;
      }
      setInfoMessage("아직 학부모 동의가 완료되지 않았어요");
    } catch (e) {
      setErrorMessage(
        e instanceof Error ? e.message : "동의 상태를 확인하지 못했어요",
      );
    } finally {
      setChecking(false);
    }
  }

  async function handleCopyLinkCode() {
    const code = profile?.link_code;
    if (!code) return;
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setErrorMessage("연결 코드를 복사하지 못했어요. 직접 입력해 주세요");
    }
  }

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-6 py-8">
      {step === "loading" && (
        <div className="rounded-2xl border border-gray-200 bg-white p-6 text-center text-sm text-gray-500">
          동의 상태를 확인하는 중이에요…
        </div>
      )}

      {/* S1-01: 첫 로그인 1회 AI 사용 고지 */}
      {step === "notice" && (
        <section className="space-y-5 rounded-2xl border border-gray-200 bg-white p-6">
          <div className="space-y-1">
            <p className="text-xs font-semibold text-violet-700">1단계 · AI 사용 안내</p>
            <h1 className="text-xl font-bold text-gray-900">
              AI가 복습 대화와 힌트를 만들어요
            </h1>
          </div>

          <div className="space-y-2.5 rounded-xl bg-gray-50 p-4 text-sm leading-relaxed text-gray-700">
            <p>
              이음에서는 AI가 수업 복습을 돕기 위해 <strong>학습 계획 선택지</strong>,{" "}
              <strong>복습 대화</strong>, <strong>단계별 힌트와 풀이</strong>를 만들어요.
            </p>
            <p>
              AI가 만든 내용에는 <strong>AI</strong> 표시가 붙으며, 공부한 내용은
              주간 리포트로 보호자에게도 안내돼요.
            </p>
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
            type="button"
            disabled={!profile}
            onClick={() => {
              setErrorMessage(null);
              setStep("consent");
            }}
            className="w-full rounded-lg bg-gray-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-gray-800 disabled:cursor-not-allowed disabled:opacity-50"
          >
            확인하고 다음으로
          </button>
        </section>
      )}

      {/* S1-02: 본인 동의 */}
      {step === "consent" && (
        <section className="space-y-5 rounded-2xl border border-gray-200 bg-white p-6">
          <div className="space-y-1">
            <p className="text-xs font-semibold text-violet-700">2단계 · 본인 동의</p>
            <h1 className="text-xl font-bold text-gray-900">
              시작하기 전에 동의가 필요해요
            </h1>
            <p className="text-sm text-gray-600">
              아래 두 가지 필수 항목에 모두 동의해야 다음으로 진행할 수 있어요.
            </p>
          </div>

          <form onSubmit={handleConsentSubmit} className="space-y-4">
            <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-gray-200 p-3.5 hover:bg-gray-50">
              <input
                type="checkbox"
                checked={serviceAgreed}
                onChange={(e) => setServiceAgreed(e.target.checked)}
                className="mt-0.5 h-4 w-4 accent-gray-900"
              />
              <span className="text-sm text-gray-800">
                <strong className="block font-semibold text-gray-900">
                  [필수] 서비스 이용 동의
                </strong>
                <span className="mt-0.5 block text-xs text-gray-600">
                  수업 계획·복습 대화·회고 기록을 저장하고 AI 학습 코치 기능을 이용하는 데 동의해요.
                </span>
              </span>
            </label>

            <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-gray-200 p-3.5 hover:bg-gray-50">
              <input
                type="checkbox"
                checked={parentReportAgreed}
                onChange={(e) => setParentReportAgreed(e.target.checked)}
                className="mt-0.5 h-4 w-4 accent-gray-900"
              />
              <span className="text-sm text-gray-800">
                <strong className="block font-semibold text-gray-900">
                  [필수] 보호자 리포트 제공 동의
                </strong>
                <span className="mt-0.5 block text-xs text-gray-600">
                  주간 계획 실행률·복습 횟수·이해도와 복습 요약이 연결된 학부모에게 제공되는 데 동의해요.
                </span>
              </span>
            </label>

            {errorMessage && (
              <p
                role="alert"
                className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
              >
                {errorMessage}
              </p>
            )}

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  setErrorMessage(null);
                  setStep("notice");
                }}
                className="rounded-lg border border-gray-300 px-4 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50"
              >
                이전
              </button>
              <button
                type="submit"
                disabled={submitting || !serviceAgreed || !parentReportAgreed}
                className="flex-1 rounded-lg bg-gray-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-gray-800 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {submitting ? "저장 중…" : "동의하고 계속하기"}
              </button>
            </div>
          </form>
        </section>
      )}

      {/* S1-03: 학부모 동의 대기 */}
      {step === "waiting" && (
        <section className="space-y-5 rounded-2xl border border-gray-200 bg-white p-6">
          <div className="space-y-1">
            <span className="inline-block rounded bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-800">
              잠금 상태
            </span>
            <h1 className="text-xl font-bold text-gray-900">
              학부모 동의를 기다리고 있어요
            </h1>
            <p className="text-sm text-gray-600">
              학부모님이 아래 연결 코드를 입력해 법정대리인 동의를 마칠 때까지
              수업 달력·계획·복습·회고 화면은 잠겨 있어요.
            </p>
          </div>

          <div className="rounded-xl border border-gray-200 bg-gray-50 p-4 text-center">
            <p className="text-xs font-medium text-gray-500">학부모 연결 코드</p>
            <p className="mt-1.5 font-mono text-2xl font-bold tracking-widest text-gray-900">
              {profile?.link_code ?? "–"}
            </p>
            {profile?.link_code && (
              <button
                type="button"
                onClick={handleCopyLinkCode}
                className="mt-3 rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-100"
              >
                {copied ? "복사했어요" : "코드 복사"}
              </button>
            )}
          </div>

          <p className="text-xs leading-relaxed text-gray-500">
            학부모님이 로그인 후 자녀 연결·동의 화면에서 위 코드를 입력하고
            동의를 완료하면 아래 버튼을 눌러 바로 시작할 수 있어요.
          </p>

          {infoMessage && (
            <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">
              {infoMessage}
            </p>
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
            type="button"
            disabled={checking}
            onClick={handleCheckUnlocked}
            className="w-full rounded-lg bg-gray-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-gray-800 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {checking ? "확인 중…" : "학부모 동의 완료 확인하기"}
          </button>
        </section>
      )}
    </main>
  );
}
