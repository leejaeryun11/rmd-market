// 구매자 목록 위쪽: 운영자가 묶은 패키지 카드 (판매 중인 것만)

import Link from "next/link";
import { getBuyerPackages } from "@/lib/server/catalog";
import { formatWon } from "@/lib/format";
import { SITE_LABEL } from "@/lib/sites";

export default async function PackageList() {
  // 패키지를 못 읽어도 개별 동작 목록은 보여야 하므로, 실패하면 패키지 칸만 숨긴다
  const packages = await getBuyerPackages().catch((e: unknown) => {
    console.error("패키지 목록을 읽지 못했습니다:", e instanceof Error ? e.message : e);
    return [];
  });
  if (packages.length === 0) return null;
  return (
    <div className="flex flex-col gap-3">
      <h2 className="text-lg font-semibold">묶음 패키지</h2>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {packages.map((p) => {
          const off = p.separateTotal > 0 ? Math.round((1 - p.price / p.separateTotal) * 100) : 0;
          return (
            <Link key={p.id} href={`/buyer/packages/${p.id}`} className="glass neon-top neon-hover accent-violet flex flex-col gap-2 rounded-2xl p-5">
              <span className="flex items-start justify-between gap-2">
                <span className="text-lg font-semibold">{p.name}</span>
                {p.site && <span className="shrink-0 rounded-md bg-white/70 px-2 py-0.5 text-xs text-slate-700">{SITE_LABEL[p.site]}</span>}
              </span>
              <span className="line-clamp-2 text-sm text-slate-700">{p.description}</span>
              <span className="text-xs text-slate-600">
                동작 {p.motions.length}개 · {p.motions.slice(0, 3).map((m) => m.name).join(", ")}
                {p.motions.length > 3 ? " 외" : ""}
              </span>
              <span className="mt-auto flex items-baseline gap-2 pt-2">
                <span className="eyebrow text-base tracking-normal">{formatWon(p.price)}</span>
                {off > 0 && (
                  <span className="text-xs text-slate-500 line-through">{formatWon(p.separateTotal)}</span>
                )}
                {off > 0 && <span className="text-xs font-semibold text-rose-600">{off}% 할인</span>}
              </span>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
