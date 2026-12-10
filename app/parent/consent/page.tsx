"use client";

// P1 자녀 연결·법정대리인 동의. 담당: 희찬 (기능 명세서 P1-01~03, COM-02·05, 통일 명세서 4장·8장·10장)
// 데이터는 @/lib/db(getChild, getConsentStatus)와 POST /api/parent-links, POST /api/consents만 사용합니다.

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { getChild, getConsentStatus } from "@/lib/db";
import type { ApiResponse, ErrorCode } from "@/lib/api/response";
import type { Profile } from "@/types/database";

type Step = "loading" | "link" | "consent";

function toParentLinkErrorMessage(code: ErrorCode, message: string): string {
  if (code === "INVALID_CODE") {
    return message || "없는 연결 코드예요";
  }
  if (code === "ALREADY_LINKED") {
    return message || "이미 연결된 코드이거나 연결된 자녀가 있어요";
  }
  return message || "자녀를 연결하지 못했어요. 잠시 후 다시 시도해 주세요";
}

export default function ParentConsentPage() {
  const router = useRouter();
  const [step, setStep] = useState<Step>("loading");
  const [linkedChild, setLinkedChild] = useState<Pick<
    Profile,
    "id" | "name"
  > | null>(null);
  const [linkCode, setLinkCode] = useState("");
  const [guardianAgreed, setGuardianAgreed] = useState(false);
  const [overseasTransferAgreed, setOverseasTransferAgreed] = useState(false);
  const [aiImprovementAgreed, setAiImprovementAgreed] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [retryingStatus, setRetryingStatus] = useState(false);
  const [consentLoadError, setConsentLoadError] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    async function load() {
      let child: Pick<Profile, "id" | "name"> | null = null;
      try {
        child = await getChild();
      } catch (e) {
        if (!active) return;
        setErrorMessage(
          e instanceof Error ? e.message : "연결 상태를 불러오지 못했어요",
        );
        setStep("link");
        return;
      }

      if (!active) return;
      if (!child) {
        // 자녀 연결 전이면 P1-01부터 진행 (COM-02)
        setStep("link");
        return;
      }

      // 연결된 자녀가 확인되면 먼저 상태를 확정해 둠 (동의 상태 조회가 실패해도 link 화면에 갇히지 않음)
      setLinkedChild(child);

      try {
        const status = await getConsentStatus(child.id);
        if (!active) return;

        if (status.guardian_done) {
          // 학부모 필수 동의까지 완료된 상태면 학부모 홈(P2)으로 이동 (COM-02)
          router.replace("/parent");
          router.refresh();
          return;
        }

        setAiImprovementAgreed(status.ai_improvement === true);
        setConsentLoadError(null);
      } catch (e) {
        if (!active) return;
        setConsentLoadError(
          e instanceof Error ? e.message : "동의 상태를 불러오지 못했어요",
        );
      }

      setStep("consent");
    }

    load();
    return () => {
      active = false;
    };
  }, [router]);

  async function handleRetryConsentStatus() {
    if (!linkedChild) return;
    setRetryingStatus(true);
    setConsentLoadError(null);
    try {
      const status = await getConsentStatus(linkedChild.id);
      if (status.guardian_done) {
        router.replace("/parent");
        router.refresh();
        return;
      }
      setAiImprovementAgreed(status.ai_improvement === true);
    } catch (e) {
      setConsentLoadError(
        e instanceof Error ? e.message : "동의 상태를 불러오지 못했어요",
      );
    } finally {
      setRetryingStatus(false);
    }
  }

  async function handleLinkSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErrorMessage(null);

    const normalized = linkCode.trim().toUpperCase();
    if (!normalized) {
      setErrorMessage("연결 코드를 입력해 주세요");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/parent-links", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ link_code: normalized }),
      });
      const body = (await res.json()) as ApiResponse<{
        student_id: string;
        student_name: string;
      }>;

      if (!res.ok || !body.ok) {
        setErrorMessage(
          body.ok
            ? "자녀를 연결하지 못했어요"
            : toParentLinkErrorMessage(body.error.code, body.error.message),
        );
        return;
      }

      setLinkedChild({
        id: body.data.student_id,
        name: body.data.student_name,
      });
      setStep("consent");
    } catch {
      setErrorMessage("자녀를 연결하지 못했어요. 잠시 후 다시 시도해 주세요");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleConsentSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErrorMessage(null);

    if (!linkedChild) {
      setErrorMessage("연결된 자녀 정보를 찾지 못했어요. 다시 시도해 주세요");
      setStep("link");
      return;
    }
    if (!guardianAgreed || !overseasTransferAgreed) {
      setErrorMessage(
        "개인정보 처리 동의와 국외 이전(AI API) 고지에 모두 동의해 주세요",
      );
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/consents", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          student_id: linkedChild.id,
          items: [
            { type: "guardian", agreed: true },
            { type: "overseas_transfer", agreed: true },
            // P1-03: 선택 동의(동의 여부만 저장, 체크하지 않아도 진행 가능)
            { type: "ai_improvement", agreed: aiImprovementAgreed },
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

      // 학부모 동의 완료 후 P2(학부모 홈)로 이동 (COM-02, proxy.ts 연동)
      router.replace("/parent");
      router.refresh();
    } catch {
      setErrorMessage("동의를 저장하지 못했어요. 잠시 후 다시 시도해 주세요");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-6 py-8">
      {step === "loading" && (
        <div className="rounded-2xl border border-gray-200 bg-white p-6 text-center text-sm text-gray-500">
          연결·동의 상태를 확인하는 중이에요…
        </div>
      )}

      {/* P1-01: 자녀 연결 코드 입력 */}
      {step === "link" && (
        <section className="space-y-5 rounded-2xl border border-gray-200 bg-white p-6">
          <div className="space-y-1">
            <p className="text-xs font-semibold text-violet-700">
              1단계 · 자녀 연결
            </p>
            <h1 className="text-xl font-bold text-gray-900">
              자녀 연결 코드를 입력해 주세요
            </h1>
            <p className="text-sm text-gray-600">
              자녀의 동의 대기 화면에 표시된 6자리 연결 코드를 입력하면 1:1로
              연결돼요.
            </p>
          </div>

          <form onSubmit={handleLinkSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="parent-link-code"
                className="mb-1.5 block text-sm font-medium text-gray-700"
              >
                자녀 연결 코드
              </label>
              <input
                id="parent-link-code"
                type="text"
                required
                maxLength={6}
                value={linkCode}
                onChange={(e) => setLinkCode(e.target.value.toUpperCase())}
                placeholder="6자리 코드 입력"
                className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-center font-mono text-base tracking-widest uppercase text-gray-900 outline-none focus:border-gray-900"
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
              className="w-full rounded-lg bg-gray-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-gray-800 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {submitting ? "연결 중…" : "자녀 연결하고 다음으로"}
            </button>
          </form>
        </section>
      )}

      {/* P1-02 법정대리인 필수 동의 + P1-03 AI 개선 활용 선택 동의 */}
      {step === "consent" && (
        <section className="space-y-5 rounded-2xl border border-gray-200 bg-white p-6">
          <div className="space-y-1">
            <p className="text-xs font-semibold text-violet-700">
              2단계 · 법정대리인 동의
            </p>
            <h1 className="text-xl font-bold text-gray-900">
              법정대리인 동의가 필요해요
            </h1>
            <p className="text-sm text-gray-600">
              필수 항목에 동의하면 자녀의 앱 사용 잠금이 해제돼요.
            </p>
          </div>

          <div className="flex items-center justify-between rounded-xl bg-gray-50 px-4 py-3 text-sm">
            <span className="text-gray-600">연결된 자녀</span>
            <span className="font-semibold text-gray-900">
              {linkedChild?.name || "–"}
            </span>
          </div>

          {consentLoadError && (
            <div
              role="alert"
              className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900"
            >
              <span>
                {consentLoadError} (아래에서 동의를 다시 진행하셔도 안전하게
                저장돼요)
              </span>
              <button
                type="button"
                disabled={retryingStatus}
                onClick={handleRetryConsentStatus}
                className="shrink-0 rounded border border-amber-300 bg-white px-2.5 py-1 font-semibold text-amber-900 hover:bg-amber-100 disabled:opacity-50"
              >
                {retryingStatus ? "확인 중…" : "다시 시도"}
              </button>
            </div>
          )}

          <form onSubmit={handleConsentSubmit} className="space-y-3">
            <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-gray-200 p-3.5 hover:bg-gray-50">
              <input
                type="checkbox"
                checked={guardianAgreed}
                onChange={(e) => setGuardianAgreed(e.target.checked)}
                className="mt-0.5 h-4 w-4 accent-gray-900"
              />
              <span className="text-sm text-gray-800">
                <strong className="block font-semibold text-gray-900">
                  [필수] 개인정보 처리 및 법정대리인 동의
                </strong>
                <span className="mt-0.5 block text-xs leading-relaxed text-gray-600">
                  자녀의 수업 계획·복습 대화·문제 사진·회고 기록 저장과 주간
                  리포트 제공을 위한 개인정보 처리에 법정대리인으로서 동의해요.
                </span>
              </span>
            </label>

            <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-gray-200 p-3.5 hover:bg-gray-50">
              <input
                type="checkbox"
                checked={overseasTransferAgreed}
                onChange={(e) => setOverseasTransferAgreed(e.target.checked)}
                className="mt-0.5 h-4 w-4 accent-gray-900"
              />
              <span className="text-sm text-gray-800">
                <strong className="block font-semibold text-gray-900">
                  [필수] 개인정보 국외 이전(AI API) 고지 및 동의
                </strong>
                <span className="mt-0.5 block text-xs leading-relaxed text-gray-600">
                  복습 대화·힌트·풀이·리포트 생성을 위해 수업·학습 내용(자녀
                  실명 제외)이 국외 AI API(Anthropic Claude)로 전송됨을 확인하고
                  동의해요.
                </span>
              </span>
            </label>

            <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-gray-200 p-3.5 hover:bg-gray-50">
              <input
                type="checkbox"
                checked={aiImprovementAgreed}
                onChange={(e) => setAiImprovementAgreed(e.target.checked)}
                className="mt-0.5 h-4 w-4 accent-gray-900"
              />
              <span className="text-sm text-gray-800">
                <strong className="block font-semibold text-gray-900">
                  [선택] AI 개선 활용 동의
                </strong>
                <span className="mt-0.5 block text-xs leading-relaxed text-gray-600">
                  가명처리된 학습 데이터를 AI 개선에 활용하는 데 동의해요.
                  체크하지 않아도 진행할 수 있어요.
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

            <button
              type="submit"
              disabled={
                submitting || !guardianAgreed || !overseasTransferAgreed
              }
              className="w-full rounded-lg bg-gray-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-gray-800 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {submitting ? "저장 중…" : "동의 완료하고 시작하기"}
            </button>
          </form>
        </section>
      )}
    </main>
  );
}
