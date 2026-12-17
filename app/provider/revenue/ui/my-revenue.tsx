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

  if (!loaded || loaded.name !== name) return <p className="text-zinc-500">수익 내역을 불러오는 중…</p>;
  const { summary } = loaded;
  if (!summary) return <p className="text-red-600">수익 내역을 불러오지 못했어요. 잠시 후 다시 들어와 주세요.</p>;
  if (summary.count === 0) {
    return (
      <p className="rounded-xl border border-dashed border-zinc-300 p-6 text-zinc-500 dark:border-zinc-700">
        아직 판매된 동작이 없어요. 내 동작이 판매되면 여기에 수익이 보여요.
      </p>
    );
  }

  return (
    <>
      <section className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-1 rounded-xl border border-zinc-200 p-5 dark:border-zinc-800">
          <span className="text-sm text-zinc-500">총 판매 금액 ({summary.count}건)</span>
          <span className="text-xl font-semibold">{formatWon(summary.total)}</span>
        </div>
        <div className="flex flex-col gap-1 rounded-xl border border-green-300 bg-green-50 p-5 dark:border-green-800 dark:bg-green-950">
          <span className="text-sm text-green-700 dark:text-green-300">내 수익 (70%)</span>
          <span className="text-2xl font-bold text-green-700 dark:text-green-300">{formatWon(summary.provider)}</span>
        </div>
      </section>
      <SalesTable summary={summary} showProvider={false} />
    </>
  );
}
