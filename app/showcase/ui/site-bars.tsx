"use client";

// 현장별 판매 중인 동작 수 막대그래프 (한 가지 값이라 한 색, 막대 끝에 숫자, 마우스를 올리면 비율 안내)

import { useState } from "react";

type Row = { label: string; value: number; note: string };

export default function SiteBars({ rows }: { rows: Row[] }) {
  const [hover, setHover] = useState<number | null>(null);
  const total = rows.reduce((s, r) => s + r.value, 0);
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <figure className="flex flex-col gap-3">
      <ul className="flex flex-col gap-2.5" aria-label="현장별 판매 중인 동작 수">
        {rows.map((r, i) => (
          <li
            key={r.label}
            className="relative grid grid-cols-[5.5rem_1fr] items-center gap-3 rounded-lg py-1"
            onMouseEnter={() => setHover(i)}
            onMouseLeave={() => setHover(null)}
          >
            <span className="text-sm text-slate-700">{r.label}</span>
            <span className="flex items-center gap-2">
              <span
                className={`h-3.5 rounded-r-[4px] bg-[#0a84ff] transition-opacity ${hover !== null && hover !== i ? "opacity-40" : ""}`}
                style={{ width: `${(r.value / max) * 85}%`, minWidth: r.value ? 4 : 0 }}
              />
              <span className="text-sm font-semibold tabular-nums text-slate-900">{r.value}</span>
            </span>
            {hover === i && (
              <span
                role="tooltip"
                className="pointer-events-none absolute -top-9 left-24 z-10 whitespace-nowrap rounded-lg bg-white/95 px-3 py-1.5 text-xs text-slate-800 shadow-lg ring-1 ring-black/5"
              >
                {r.label} {r.value}개 · 전체의 {total ? Math.round((r.value / total) * 100) : 0}% · {r.note}
              </span>
            )}
          </li>
        ))}
      </ul>
      <figcaption className="text-xs text-slate-500">지금 판매 중인 동작 데이터 기준 · 막대에 마우스를 올리면 비율이 보여요</figcaption>
    </figure>
  );
}
