// 운영자: 전체 판매 현황과 30% 수익 (PLAN 작업 10)

import Link from "next/link";
import { Suspense } from "react";
import RoleGate from "@/app/ui/role-gate";
import { isAdminRequest } from "@/lib/server/role";
import AdminLogin from "@/app/admin/ui/admin-login";
import SalesTable from "@/app/ui/sales-table";
import { formatWon } from "@/lib/format";
import { summarizeSales } from "@/lib/revenue";
import { getSales } from "@/lib/server/sales";

export default function SalesPage() {
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-8 px-6 py-10">
      <RoleGate role="admin">
        <section className="flex flex-col gap-2">
          <Link href="/admin" className="text-sm text-zinc-500 hover:underline">
            ← 운영자 화면
          </Link>
          <p className="text-sm font-semibold text-blue-600">판매 현황</p>
          <h1 className="text-2xl font-bold">전체 판매와 R.M.D 수익</h1>
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            판매 금액의 30%가 R.M.D Market 몫, 70%가 영상 제공자 몫이에요. 실습이라 샘플 판매 기록으로 계산해요.
          </p>
        </section>
        <Suspense fallback={<p className="text-zinc-500">판매 현황을 불러오는 중…</p>}>
          <Sales />
        </Suspense>
      </RoleGate>
    </main>
  );
}

async function Sales() {
  // 운영자 비밀번호로 받은 운영자 표가 없으면 운영자 데이터(원본 영상 주소 등)를 내려보내지 않고 비밀번호 입력란을 보여 준다
  if (!(await isAdminRequest())) return <AdminLogin />;
  const summary = summarizeSales(await getSales());
  if (summary.count === 0) {
    return <p className="rounded-xl border border-dashed border-zinc-300 p-6 text-zinc-500 dark:border-zinc-700">아직 판매 기록이 없어요.</p>;
  }
  return (
    <>
      <section className="grid gap-4 sm:grid-cols-3">
        <div className="flex flex-col gap-1 rounded-xl border border-zinc-200 p-5 dark:border-zinc-800">
          <span className="text-sm text-zinc-500">전체 판매 금액 ({summary.count}건)</span>
          <span className="text-xl font-semibold">{formatWon(summary.total)}</span>
        </div>
        <div className="flex flex-col gap-1 rounded-xl border border-zinc-200 p-5 dark:border-zinc-800">
          <span className="text-sm text-zinc-500">영상 제공자 몫 (70%)</span>
          <span className="text-xl font-semibold">{formatWon(summary.provider)}</span>
        </div>
        <div className="flex flex-col gap-1 rounded-xl border border-blue-300 bg-blue-50 p-5 dark:border-blue-800 dark:bg-blue-950">
          <span className="text-sm text-blue-700 dark:text-blue-300">R.M.D 수익 (30%)</span>
          <span className="text-2xl font-bold text-blue-700 dark:text-blue-300">{formatWon(summary.platform)}</span>
        </div>
      </section>
      <SalesTable summary={summary} showProvider />
    </>
  );
}
