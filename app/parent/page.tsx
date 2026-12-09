"use client";

// P2 주간 리포트 (학부모 홈). 담당: 희찬 (기능 명세서 P2-01~03, COM-06, 통일 명세서 4장·8장·10장)
// 데이터는 @/lib/db(getChild, getWeeklyReports)만, 날짜·시각 표시는 @/lib/utils/time만 사용합니다.
// AI 주간 요약에는 'AI·참고용'(AiBadge variant="reference")을 붙이고, 선생님 코멘트에는 AI 표시를 붙이지 않습니다.

import { useEffect, useState } from "react";
import AiBadge from "@/components/AiBadge";
import { getChild, getWeeklyReports } from "@/lib/db";
import { formatKstDay, formatKstTime, toKstDate } from "@/lib/utils/time";
import type { Profile, WeeklyReport } from "@/types/database";

function formatReportPeriod(report: WeeklyReport): string {
  const startDay = toKstDate(new Date(report.period_start));
  const endDay = toKstDate(new Date(report.period_end));
  return `${formatKstDay(startDay)} ${formatKstTime(report.period_start)} ~ ${formatKstDay(endDay)} ${formatKstTime(report.period_end)}`;
}

export default function ParentHomePage() {
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [child, setChild] = useState<Pick<Profile, "id" | "name"> | null>(null);
  const [reports, setReports] = useState<WeeklyReport[]>([]);
  const [selectedReportId, setSelectedReportId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    async function load() {
      try {
        const linkedChild = await getChild();
        if (!active) return;
        setChild(linkedChild);

        if (!linkedChild) {
          setReports([]);
          return;
        }

        const list = await getWeeklyReports(linkedChild.id);
        if (!active) return;
        setReports(list);
        if (list.length > 0) {
          setSelectedReportId(list[0].id);
        }
      } catch (e) {
        if (!active) return;
        setLoadError(
          e instanceof Error ? e.message : "주간 리포트를 불러오지 못했어요",
        );
      } finally {
        if (active) setLoading(false);
      }
    }

    load();
    return () => {
      active = false;
    };
  }, []);

  const selectedReport =
    reports.find((r) => r.id === selectedReportId) ?? reports[0] ?? null;

  return (
    <main className="mx-auto w-full max-w-2xl space-y-5 px-4 py-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-bold text-gray-900">주간 리포트</h1>
          {child && (
            <p className="mt-1 text-sm text-gray-600">
              {child.name} 학생의 주간 학습 현황이에요.
            </p>
          )}
        </div>
      </div>

      {loading ? (
        <div className="rounded-2xl border border-gray-200 bg-white p-6 text-center text-sm text-gray-500">
          주간 리포트를 불러오는 중이에요…
        </div>
      ) : loadError ? (
        <p
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          {loadError}
        </p>
      ) : !child ? (
        <div className="rounded-2xl border border-gray-200 bg-white p-6 text-center text-sm text-gray-600">
          연결된 자녀 정보가 없어요.
        </div>
      ) : reports.length === 0 ? (
        /* P2-03: 리포트가 하나도 없을 때 */
        <section className="rounded-2xl border border-gray-200 bg-white p-8 text-center">
          <p className="text-base font-semibold text-gray-800">
            첫 리포트는 이번 주 일요일 21:00에 만들어져요
          </p>
          <p className="mt-2 text-xs text-gray-500">
            일요일 21:00 이후 리포트가 자동으로 생성되면 이 화면에서 확인할 수
            있어요.
          </p>
        </section>
      ) : selectedReport ? (
        <>
          {/* P2-01 선택된 주간 리포트 요약 */}
          <section className="space-y-4 rounded-2xl border border-gray-200 bg-white p-5">
            <div className="border-b border-gray-100 pb-3">
              <h2 className="text-base font-bold text-gray-900">
                {formatKstDay(selectedReport.week_start)} 주 리포트
              </h2>
              <p className="mt-0.5 text-xs text-gray-500">
                리포트 기간: {formatReportPeriod(selectedReport)}
              </p>
            </div>

            {!selectedReport.has_activity ? (
              /* P2-03: 리포트는 생성되었으나 해당 주 활동 기록이 없을 때 */
              <div className="rounded-xl bg-gray-50 p-6 text-center">
                <p className="text-sm font-semibold text-gray-700">
                  이번 주 기록이 없어요
                </p>
              </div>
            ) : (
              <>
                {/* 핵심 지표 (값 없으면 '–') */}
                <div className="grid grid-cols-3 gap-2.5">
                  <div className="rounded-xl bg-gray-50 p-3 text-center">
                    <p className="text-[11px] font-medium text-gray-500">
                      계획 실행률
                    </p>
                    <p className="mt-1 text-lg font-bold text-gray-900">
                      {selectedReport.plan_rate !== null
                        ? `${selectedReport.plan_rate}%`
                        : "–"}
                    </p>
                  </div>

                  <div className="rounded-xl bg-gray-50 p-3 text-center">
                    <p className="text-[11px] font-medium text-gray-500">
                      복습 횟수
                    </p>
                    <p className="mt-1 text-lg font-bold text-gray-900">
                      {selectedReport.review_count}회
                    </p>
                  </div>

                  <div className="rounded-xl bg-gray-50 p-3 text-center">
                    <p className="text-[11px] font-medium text-gray-500">
                      평균 이해도
                    </p>
                    <p className="mt-1 text-lg font-bold text-gray-900">
                      {selectedReport.avg_understanding !== null
                        ? `${Number(selectedReport.avg_understanding).toFixed(1)} / 5점`
                        : "–"}
                    </p>
                  </div>
                </div>

                {/* AI 주간 요약 ('AI·참고용' 표시) */}
                <div className="space-y-2 rounded-xl border border-violet-100 bg-violet-50/40 p-4">
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-bold text-gray-900">
                      이번 주 학습 요약
                    </h3>
                    <AiBadge variant="reference" />
                  </div>
                  <p className="whitespace-pre-wrap text-sm leading-relaxed text-gray-800">
                    {selectedReport.ai_summary || "–"}
                  </p>
                </div>
              </>
            )}

            {/* 선생님 코멘트 (수업 날짜별 원문, AI 표시 없음) */}
            <div className="space-y-2.5 border-t border-gray-100 pt-4">
              <h3 className="text-sm font-bold text-gray-900">선생님 코멘트</h3>
              {selectedReport.comments.length === 0 ? (
                <p className="rounded-xl bg-gray-50 p-3.5 text-xs text-gray-500">
                  등록된 선생님 코멘트가 없어요.
                </p>
              ) : (
                <ul className="space-y-2">
                  {selectedReport.comments.map((item, idx) => (
                    <li
                      key={`${item.lesson_date}-${idx}`}
                      className="rounded-xl border border-gray-200 bg-gray-50 p-3.5 text-sm"
                    >
                      <p className="text-xs font-semibold text-gray-600">
                        {formatKstDay(item.lesson_date)}
                      </p>
                      <p className="mt-1 whitespace-pre-wrap leading-relaxed text-gray-900">
                        {item.comment}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>

          {/* P2-02 지난 리포트 목록 */}
          <section className="space-y-3 rounded-2xl border border-gray-200 bg-white p-4">
            <h2 className="text-sm font-bold text-gray-900">지난 리포트 목록</h2>
            <ul className="space-y-2">
              {reports.map((report, idx) => {
                const isSelected = report.id === selectedReport.id;
                return (
                  <li key={report.id}>
                    <button
                      type="button"
                      onClick={() => setSelectedReportId(report.id)}
                      aria-pressed={isSelected}
                      className={`flex w-full items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-left text-sm transition ${
                        isSelected
                          ? "border-gray-900 bg-gray-900 text-white"
                          : "border-gray-200 bg-white text-gray-800 hover:bg-gray-50"
                      }`}
                    >
                      <div>
                        <span className="font-semibold">
                          {formatKstDay(report.week_start)} 주
                        </span>
                        {idx === 0 && (
                          <span
                            className={`ml-2 rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                              isSelected
                                ? "bg-white/20 text-white"
                                : "bg-violet-100 text-violet-700"
                            }`}
                          >
                            최신
                          </span>
                        )}
                      </div>
                      <span
                        className={`text-xs ${
                          isSelected ? "text-gray-200" : "text-gray-500"
                        }`}
                      >
                        {report.has_activity
                          ? `복습 ${report.review_count}회`
                          : "기록 없음"}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        </>
      ) : null}
    </main>
  );
}
