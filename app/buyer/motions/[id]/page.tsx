// 구매자 상세 화면: 왼쪽 3D 뼈대 미리보기, 오른쪽 이름·설명·지원 로봇·가격·구매 버튼,
// 그 아래 로봇 학습용 데이터로 바뀌는 과정과 제공 데이터 구성

import Link from "next/link";
import { Suspense } from "react";
import RoleGate from "@/app/ui/role-gate";
import SkeletonViewer from "@/app/ui/skeleton-viewer";
import BuyButton from "@/app/buyer/ui/buy-button";
import DataPipeline from "@/app/buyer/ui/data-pipeline";
import { getBuyerMotionDetail } from "@/lib/server/motions";
import { formatWon } from "@/lib/format";
import { SITE_DESCRIPTION, SITE_LABEL } from "@/lib/sites";

async function MotionDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const motion = await getBuyerMotionDetail(id);
  if (!motion) {
    return <p>찾는 동작이 없거나 판매가 끝났어요.</p>;
  }
  return (
    <div className="flex flex-col gap-10">
      <div className="grid gap-8 md:grid-cols-2">
        <SkeletonViewer joints={motion.joints} />
        <div className="flex flex-col gap-4">
          {motion.site && (
            <Link
              href={`/buyer?site=${motion.site}`}
              className="self-start rounded-full border border-cyan-300/40 bg-cyan-400/10 px-3 py-0.5 text-xs text-cyan-100 hover:bg-cyan-400/20"
            >
              {SITE_LABEL[motion.site]} 현장 · {SITE_DESCRIPTION[motion.site]}
            </Link>
          )}
          <h1 className="text-2xl font-bold text-neon sm:text-3xl">{motion.name}</h1>
          <p className="text-slate-200">{motion.description}</p>
          <div className="flex flex-col gap-1">
            <span className="text-sm font-medium text-slate-400">지원 로봇</span>
            <span className="flex flex-wrap gap-1">
              {motion.supportedRobots.map((robot) => (
                <span key={robot} className="rounded-full bg-white/5 px-2 py-0.5 text-sm">
                  {robot}
                </span>
              ))}
            </span>
          </div>
          <div className="flex flex-col gap-1">
            <span className="text-sm font-medium text-slate-400">미리보기 정보</span>
            <span className="text-sm">
              {motion.joints.frames.length}장면 · 초당 {motion.joints.fps}장면 · 관절 33개 (가상 형상)
            </span>
          </div>
          <p className="text-2xl font-bold text-cyan-300">{formatWon(motion.price)}</p>
          <BuyButton motionId={motion.id} motionName={motion.name} />
        </div>
      </div>
      <DataPipeline joints={motion.joints} supportedRobots={motion.supportedRobots} />
    </div>
  );
}

export default function MotionDetailPage({ params }: PageProps<"/buyer/motions/[id]">) {
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-6 px-6 py-10">
      <RoleGate role="buyer">
        <Link href="/buyer" className="text-sm text-cyan-300 hover:underline">
          ← 목록으로
        </Link>
        <Suspense fallback={<p className="text-slate-400">동작 정보를 불러오는 중…</p>}>
          <MotionDetail params={params} />
        </Suspense>
      </RoleGate>
    </main>
  );
}
