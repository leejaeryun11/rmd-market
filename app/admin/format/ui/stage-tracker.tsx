// AI가 지금 몇 번째 단계를 하고 있는지 보여 주는 단계 표시 (AI ①·AI ② 공용)
// 지난 단계는 ✓, 지금 단계는 깜빡이는 점과 진행률, 남은 단계는 흐리게 보인다

export type Stage = { title: string; detail: string };
export type TrackerState = "idle" | "running" | "done" | "error";

export default function StageTracker({
  stages,
  current,
  state,
  ratio,
  notes,
}: {
  stages: readonly Stage[];
  current: number; // 지금 단계 번호 (done이면 무시)
  state: TrackerState;
  ratio?: number; // 지금 단계의 진행률 0~1 (있을 때만 막대를 그린다)
  notes?: Record<number, string>; // 단계별로 덧붙일 결과 한 줄
}) {
  return (
    <ol className="flex flex-col gap-2" aria-live="polite">
      {stages.map((s, i) => {
        const done = state === "done" || (state !== "idle" && i < current);
        const active = (state === "running" || state === "error") && i === current;
        const failed = state === "error" && i === current;
        return (
          <li
            key={s.title}
            className={`flex gap-3 rounded-lg border px-3 py-2 transition-colors ${
              failed
                ? "border-rose-600/40 bg-rose-500/10"
                : active
                  ? "border-cyan-700/40 bg-cyan-600/10"
                  : done
                    ? "border-emerald-600/25 bg-emerald-600/5"
                    : "border-black/[0.07] bg-white/40 opacity-60"
            }`}
          >
            <span
              className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                failed
                  ? "bg-rose-500/80 text-white"
                  : done
                    ? "bg-emerald-600/80 text-slate-50"
                    : active
                      ? "bg-cyan-700 text-slate-50"
                      : "bg-white/70 text-slate-700"
              }`}
            >
              {failed ? "!" : done ? "✓" : i + 1}
            </span>
            <span className="flex min-w-0 flex-1 flex-col gap-1">
              <span className="flex items-center gap-2 text-sm font-medium">
                {s.title}
                {active && !failed && (
                  <span className="relative flex h-2 w-2">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-cyan-700 opacity-75" />
                    <span className="relative inline-flex h-2 w-2 rounded-full bg-cyan-700" />
                  </span>
                )}
                {active && !failed && ratio !== undefined && (
                  <span className="text-xs text-cyan-800">{Math.round(ratio * 100)}%</span>
                )}
              </span>
              <span className="text-xs text-slate-600">{notes?.[i] ?? s.detail}</span>
              {active && !failed && ratio !== undefined && (
                <span className="h-1.5 w-full overflow-hidden rounded-full bg-white/70">
                  <span className="block h-full btn-neon" style={{ width: `${Math.round(ratio * 100)}%` }} />
                </span>
              )}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
