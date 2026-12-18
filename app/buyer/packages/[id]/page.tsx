// 구매자: 묶음 패키지 상세 — 담긴 동작 목록과 가격, 한 번에 구매(내려받기)

import Link from "next/link";
import { Suspense } from "react";
import RoleGate from "@/app/ui/role-gate";
import BuyButton from "@/app/buyer/ui/buy-button";
import { getBuyerPackage } from "@/lib/server/catalog";
import { formatWon } from "@/lib/format";
import { SITE_DESCRIPTION, SITE_LABEL } from "@/lib/sites";

async function Detail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const pkg = await getBuyerPackage(id);
  if (!pkg) return <p>찾는 패키지가 없거나 판매가 끝났어요.</p>;
  const off = pkg.separateTotal > 0 ? Math.round((1 - pkg.price / pkg.separateTotal) * 100) : 0;
  return (
    <div className="grid gap-8 md:grid-cols-[3fr_2fr]">
      <section className="flex flex-col gap-4">
        {pkg.site && (
          <span className="self-start rounded-full border border-cyan-700/30 bg-cyan-600/10 px-3 py-0.5 text-xs text-cyan-800">
            {SITE_LABEL[pkg.site]} 현장 · {SITE_DESCRIPTION[pkg.site]}
          </span>
        )}
        <h1 className="text-2xl font-bold text-neon sm:text-3xl">{pkg.name}</h1>
        <p className="text-slate-800">{pkg.description}</p>
        <h2 className="mt-2 font-semibold">담긴 동작 {pkg.motions.length}개</h2>
        <ul className="glass divide-y divide-black/[0.06] rounded-xl">
          {pkg.motions.map((m) => (
            <li key={m.id}>
              <Link href={`/buyer/motions/${m.id}`} className="flex items-center justify-between px-4 py-3 text-sm hover:bg-white/60">
                <span>{m.name}</span>
                <span className="text-slate-600">{formatWon(m.price)} →</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
      <aside className="glass flex h-fit flex-col gap-3 rounded-2xl p-5">
        <p className="text-sm text-slate-600">패키지 가격</p>
        <p className="text-3xl font-bold">{formatWon(pkg.price)}</p>
        {off > 0 && (
          <p className="text-sm text-slate-600">
            따로 사면 <span className="line-through">{formatWon(pkg.separateTotal)}</span> ·{" "}
            <span className="font-semibold text-rose-600">{off}% 할인</span>
          </p>
        )}
        <BuyButton motionId={pkg.id} motionName={pkg.name} href={`/api/packages/${pkg.id}/download`} />
        <p className="text-xs text-slate-600">파일 하나에 담긴 동작 모두의 관절 데이터·로봇 학습 데이터가 들어 있어요.</p>
      </aside>
    </div>
  );
}

export default function PackagePage({ params }: PageProps<"/buyer/packages/[id]">) {
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-6 px-6 py-10">
      <RoleGate role="buyer">
        <Link href="/buyer" className="text-sm text-slate-600 hover:underline">
          ← 목록으로
        </Link>
        <Suspense fallback={<p className="text-slate-600">불러오는 중…</p>}>
          <Detail params={params} />
        </Suspense>
      </RoleGate>
    </main>
  );
}
