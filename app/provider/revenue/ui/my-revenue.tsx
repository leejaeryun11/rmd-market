"use client";

// 내 수익 내역: 처음 화면에서 넣은 이름으로 내 동작의 판매를 찾아 70% 몫을 보여 준다

import { useEffect, useState } from "react";
import SalesTable from "@/app/ui/sales-table";
import { useCurrentUser } from "@/lib/current-user";
import { formatWon } from "@/lib/format";
import type { SalesSummary } from "@/lib/revenue";
import { loadMyRevenue } from "../actions";

export default function MyRevenue() {
  const { user } = useCurrentUser();
  const name = user?.name ?? "";
  const [loaded, setLoaded] = useState<{ name: string; summary: SalesSummary | null } | null>(null);

  useEffect(() => {
    let alive = true;
    loadMyRevenue(name).then((summary) => {
      if (alive) setLoaded({ name, summary });
    });
    return () => {
      alive = false;
    };
  }, [name]);

  if (!loaded || loaded.name !== name) return <p className="text-slate-400">수익 내역을 불러오는 중…</p>;
  const { summary } = loaded;
  if (!summary) return <p className="text-rose-300">수익 내역을 불러오지 못했어요. 잠시 후 다시 들어와 주세요.</p>;
  if (summary.count === 0) {
    return (
      <p className="rounded-xl border border-dashed border-white/15 p-6 text-slate-400">
        아직 판매된 동작이 없어요. 내 동작이 판매되면 여기에 수익이 보여요.
      </p>
    );
  }

  return (
    <>
      <section className="grid gap-4 sm:grid-cols-2">
        <div className="glass neon-top accent-blue flex flex-col gap-1 rounded-xl p-5">
          <span className="text-sm text-slate-400">총 판매 금액 ({summary.count}건)</span>
          <span className="text-xl font-semibold">{formatWon(summary.total)}</span>
        </div>
        <div className="glass neon-top accent-violet flex flex-col gap-1 rounded-xl p-5">
          <span className="text-sm text-violet-300">내 수익 (70%)</span>
          <span className="text-2xl font-bold text-violet-300 drop-shadow-[0_0_10px_rgb(168_85_247/0.5)]">{formatWon(summary.provider)}</span>
        </div>
      </section>
      <SalesTable summary={summary} showProvider={false} />
    </>
  );
}
