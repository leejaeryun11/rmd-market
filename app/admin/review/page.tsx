// 운영자: 검수 대기 영상 화면 (승인·반려). 원본 영상은 운영자만 본다 (PRD 7번)

import Link from "next/link";
import { Suspense } from "react";
import RoleGate from "@/app/ui/role-gate";
import { isAdminRequest } from "@/lib/server/role";
import { getPendingMotions } from "@/lib/server/motions";
import ReviewCard from "./ui/review-card";

export default function ReviewPage() {
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-8 px-6 py-10">
      <RoleGate role="admin">
        <section className="flex flex-col gap-2">
          <Link href="/admin" className="text-sm text-slate-400 hover:underline">
            ← 운영자 화면
          </Link>
          <p className="eyebrow">검수 대기 영상</p>
          <h1 className="text-2xl font-bold text-neon sm:text-3xl">AI 검사를 통과한 영상을 검수해 주세요</h1>
          <p className="text-sm text-slate-300">
            승인하면 정형화 대기로 넘어가고, 반려하면 영상 제공자에게 사유가 보여요.
          </p>
        </section>

        <Suspense fallback={<p className="text-slate-400">검수 대기 목록을 불러오는 중…</p>}>
          <PendingList />
        </Suspense>
      </RoleGate>
    </main>
  );
}

async function PendingList() {
  // 운영자 역할이 아니면 운영자 데이터(원본 영상 주소 등)를 내려보내지 않고 안내를 보여 준다
  if (!(await isAdminRequest())) return <NotAdmin />;
  const motions = await getPendingMotions();
  if (motions.length === 0) {
    return <p className="rounded-xl border border-dashed border-white/15 p-6 text-slate-400">검수할 영상이 없어요.</p>;
  }
  return (
    <section className="flex flex-col gap-4">
      <p className="text-sm text-slate-400">{motions.length}개 대기 중</p>
      {motions.map((m) => (
        <ReviewCard key={m.id} motion={m} />
      ))}
    </section>
  );
}

// 역할 쿠키가 운영자가 아니면 운영자 데이터를 내려보내지 않고 안내만 보여 준다
function NotAdmin() {
  return <p className="glass rounded-xl p-6 text-slate-300">운영자 역할로 들어와야 볼 수 있어요. 첫 화면에서 운영자를 골라 주세요.</p>;
}
