// 영상 제공자: 수익 내역 (내 동작의 판매 실적과 70% 수익)

import Link from "next/link";
import RoleGate from "@/app/ui/role-gate";
import MyRevenue from "./ui/my-revenue";

export default function RevenuePage() {
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-8 px-6 py-10">
      <RoleGate role="provider">
        <section className="flex flex-col gap-2">
          <Link href="/provider" className="text-sm text-zinc-500 hover:underline">
            ← 영상 제공자 화면
          </Link>
          <p className="text-sm font-semibold text-blue-600">수익 내역</p>
          <h1 className="text-2xl font-bold">내 동작의 판매 실적</h1>
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            판매 금액의 70%가 영상 제공자 몫이에요. 실습이라 실제 정산은 없고, 샘플 판매 기록으로 계산해요.
          </p>
        </section>
        <MyRevenue />
      </RoleGate>
    </main>
  );
}
