// 구매자 첫 화면: 위쪽 검색창, 아래 판매 중인 동작 카드 목록

import { Suspense } from "react";
import RoleGate from "@/app/ui/role-gate";
import MotionList from "./ui/motion-list";

export default function BuyerPage() {
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-8 px-6 py-10">
      <RoleGate role="buyer">
        <section className="flex flex-col gap-2">
          <p className="text-sm font-semibold text-blue-600">구매자 화면</p>
          <h1 className="text-2xl font-bold">로봇에 가르칠 동작을 찾아보세요</h1>
        </section>

        <section className="flex flex-col gap-4">
          <h2 className="text-lg font-semibold">판매 중인 동작</h2>
          <Suspense fallback={<p className="text-zinc-500">동작 목록을 불러오는 중…</p>}>
            <MotionList />
          </Suspense>
        </section>
      </RoleGate>
    </main>
  );
}
