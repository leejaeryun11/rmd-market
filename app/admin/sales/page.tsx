// 운영자: 전체 판매 현황과 30% 수익 (PLAN 작업 10)

import Link from "next/link";
import { Suspense } from "react";
import RoleGate from "@/app/ui/role-gate";
import { isAdminRequest } from "@/lib/server/role";
import SalesTable from "@/app/ui/sales-table";
import { formatWon } from "@/lib/format";
import { summarizeSales } from "@/lib/revenue";
import { getSales } from "@/lib/server/sales";

export default function SalesPage() {
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-8 px-6 py-10">
      <RoleGate role="admin">
        <section className="flex flex-col gap-2">
          <Link href="/admin" className="text-sm text-slate-400 hover:underline">
            ← 운영자 화면
          </Link>
          <p className="eyebrow">판매 현황</p>
          <h1 className="text-2xl font-bold text-neon sm:text-3xl">전체 판매와 R.M.D 수익</h1>
          <p className="text-sm text-slate-300">
            판매 금액의 30%가 R.M.D Market 몫, 70%가 영상 제공자 몫이에요. 실습이라 샘플 판매 기록으로 계산해요.
          </p>
        </section>
        <Suspense fallback={<p className="text-slate-400">판매 현황을 불러오는 중…</p>}>
          <Sales />
        </Suspense>
      </RoleGate>
    </main>
  );
}

async function Sales() {
  // 운영자 역할이 아니면 운영자 데이터(원본 영상 주소 등)를 내려보내지 않고 안내를 보여 준다
  if (!(await isAdminRequest())) return <NotAdmin />;
  const summary = summarizeSales(await getSales());
  if (summary.count === 0) {
    return <p className="rounded-xl border border-dashed border-white/15 p-6 text-slate-400">아직 판매 기록이 없어요.</p>;
  }
  return (
    <>
      <section className="grid gap-4 sm:grid-cols-3">
        <div className="glass neon-top accent-blue flex flex-col gap-1 rounded-xl p-5">
          <span className="text-sm text-slate-400">전체 판매 금액 ({summary.count}건)</span>
          <span className="text-xl font-semibold">{formatWon(summary.total)}</span>
        </div>
        <div className="glass neon-top accent-violet flex flex-col gap-1 rounded-xl p-5">
          <span className="text-sm text-slate-400">영상 제공자 몫 (70%)</span>
          <span className="text-xl font-semibold">{formatWon(summary.provider)}</span>
        </div>
        <div className="glass neon-top accent-green flex flex-col gap-1 rounded-xl p-5">
          <span className="text-sm text-emerald-300">R.M.D 수익 (30%)</span>
          <span className="text-2xl font-bold text-emerald-300 drop-shadow-[0_0_10px_rgb(52_211_153/0.5)]">{formatWon(summary.platform)}</span>
        </div>
      </section>
      <SalesTable summary={summary} showProvider />
    </>
  );
}

// 역할 쿠키가 운영자가 아니면 운영자 데이터를 내려보내지 않고 안내만 보여 준다
function NotAdmin() {
  return <p className="glass rounded-xl p-6 text-slate-300">운영자 역할로 들어와야 볼 수 있어요. 첫 화면에서 운영자를 골라 주세요.</p>;
}
