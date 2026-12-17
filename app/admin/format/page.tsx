// 운영자: AI 자동 정형화와 판매 등록 화면 (PLAN 작업 9)

import Link from "next/link";
import { Suspense } from "react";
import RoleGate from "@/app/ui/role-gate";
import { isAdminRequest } from "@/lib/server/role";
import { getFormatQueue } from "@/lib/server/motions";
import FormatCard from "./ui/format-card";
import SaleCard from "./ui/sale-card";

export default function FormatPage() {
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-8 px-6 py-10">
      <RoleGate role="admin">
        <section className="flex flex-col gap-2">
          <Link href="/admin" className="text-sm text-slate-400 hover:underline">
            ← 운영자 화면
          </Link>
          <p className="eyebrow">정형화와 판매 등록</p>
          <h1 className="text-2xl font-bold text-neon sm:text-3xl">승인한 영상을 로봇 학습용 데이터로 만들어요</h1>
          <p className="text-sm text-slate-300">
            정형화는 내 브라우저 안에서 MediaPipe로 해요. 결과를 3D로 확인하고 가격을 넣어 승인해야 판매 목록에 올라가요.
          </p>
        </section>

        <Suspense fallback={<p className="text-slate-400">목록을 불러오는 중…</p>}>
          <Queue />
        </Suspense>
      </RoleGate>
    </main>
  );
}

async function Queue() {
  // 운영자 역할이 아니면 운영자 데이터(원본 영상 주소 등)를 내려보내지 않고 안내를 보여 준다
  if (!(await isAdminRequest())) return <NotAdmin />;
  const { approved, formatted } = await getFormatQueue();
  return (
    <>
      <section className="flex flex-col gap-4">
        <h2 className="text-lg font-semibold">1. 정형화 대기 ({approved.length})</h2>
        {approved.length === 0 ? (
          <Empty text="정형화할 영상이 없어요. 검수 대기 영상에서 먼저 승인해 주세요." />
        ) : (
          approved.map((m) => <FormatCard key={m.id} motion={m} />)
        )}
      </section>
      <section className="flex flex-col gap-4">
        <h2 className="text-lg font-semibold">2. 판매 승인 대기 ({formatted.length})</h2>
        {formatted.length === 0 ? (
          <Empty text="판매 승인을 기다리는 동작이 없어요." />
        ) : (
          formatted.map((m) => m.joints && <SaleCard key={m.id} motion={m} joints={m.joints} />)
        )}
      </section>
    </>
  );
}

function Empty({ text }: { text: string }) {
  return <p className="rounded-xl border border-dashed border-white/15 p-6 text-slate-400">{text}</p>;
}

// 역할 쿠키가 운영자가 아니면 운영자 데이터를 내려보내지 않고 안내만 보여 준다
function NotAdmin() {
  return <p className="glass rounded-xl p-6 text-slate-300">운영자 역할로 들어와야 볼 수 있어요. 첫 화면에서 운영자를 골라 주세요.</p>;
}
