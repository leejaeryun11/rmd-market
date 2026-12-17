// 자동화 처리 현황판: 영상이 AI 검사 → 운영자 검수 → AI 정형화 → 판매로 흘러가는 단계별 개수와 요약 숫자

export type Stage = { label: string; count: number; hint: string };
export type Stat = { label: string; value: string };

export default function PipelineBoard({
  title,
  stages,
  stats,
  note,
}: {
  title: string;
  stages: Stage[];
  stats: Stat[];
  note?: string;
}) {
  return (
    <section className="glass neon-top accent-blue flex flex-col gap-5 rounded-2xl p-5">
      <div className="flex items-center justify-between">
        <p className="eyebrow">{title}</p>
        <span className="flex items-center gap-2 text-xs text-emerald-300">
          <span className="relative flex h-2 w-2">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-60" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
          </span>
          자동 처리 중
        </span>
      </div>

      <ol className="relative flex flex-col gap-3">
        {/* 단계를 잇는 세로 흐름선 */}
        <span aria-hidden className="absolute bottom-4 left-[15px] top-4 w-px bg-gradient-to-b from-cyan-400/70 via-violet-400/60 to-emerald-400/70" />
        {stages.map((stage, i) => (
          <li key={stage.label} className="relative flex items-center gap-4">
            <span
              className={`z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border text-xs font-bold ${
                stage.count > 0
                  ? "border-cyan-300 bg-slate-950 text-cyan-200 shadow-[0_0_12px_rgb(34_211_238/0.5)]"
                  : "border-white/15 bg-slate-950 text-slate-500"
              }`}
            >
              {i + 1}
            </span>
            <span className="flex flex-1 flex-col">
              <span className="text-sm font-medium">{stage.label}</span>
              <span className="text-xs text-slate-400">{stage.hint}</span>
            </span>
            <span className={`text-xl font-bold tabular-nums ${stage.count > 0 ? "text-slate-50" : "text-slate-600"}`}>
              {stage.count}
            </span>
          </li>
        ))}
      </ol>

      <div className="grid grid-cols-2 gap-3 border-t border-white/10 pt-4">
        {stats.map((stat) => (
          <div key={stat.label} className="rounded-xl bg-white/5 p-3">
            <p className="text-xs text-slate-400">{stat.label}</p>
            <p className="text-lg font-bold text-cyan-200">{stat.value}</p>
          </div>
        ))}
      </div>
      {note && <p className="text-xs text-slate-500">{note}</p>}
    </section>
  );
}
