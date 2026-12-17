// 판매 중인 동작 목록 (서버에서 Supabase를 읽어 그린다). 위쪽 현장 탭으로 가정·공장·병원·공통 동작을 거른다

import Link from "next/link";
import { getBuyerMotions } from "@/lib/server/motions";
import { SITE_DESCRIPTION, SITE_LABEL, SITES, type Site } from "@/lib/sites";
import MotionCard from "./motion-card";

export default async function MotionList({ site }: { site: Site | null }) {
  const all = await getBuyerMotions();
  if (all.length === 0) {
    return <p className="text-slate-400">아직 판매 중인 동작이 없어요.</p>;
  }
  const count = (s: Site) => all.filter((m) => m.site === s).length;
  const motions = site ? all.filter((m) => m.site === site) : all;

  return (
    <div className="flex flex-col gap-4">
      <nav aria-label="현장별 분류" className="flex flex-wrap gap-2">
        <SiteTab href="/buyer" active={site === null} label="전체" count={all.length} />
        {SITES.map((s) => (
          <SiteTab key={s} href={`/buyer?site=${s}`} active={site === s} label={SITE_LABEL[s]} count={count(s)} />
        ))}
      </nav>
      {site && <p className="text-sm text-slate-400">{SITE_LABEL[site]}: {SITE_DESCRIPTION[site]}</p>}
      {motions.length === 0 ? (
        <p className="text-slate-400">이 현장에는 아직 판매 중인 동작이 없어요.</p>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {motions.map((m) => (
            <MotionCard key={m.id} motion={m} />
          ))}
        </div>
      )}
    </div>
  );
}

function SiteTab({ href, active, label, count }: { href: string; active: boolean; label: string; count: number }) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={`rounded-full border px-4 py-1.5 text-sm transition-colors ${
        active
          ? "border-cyan-300/60 bg-cyan-400/15 text-cyan-100"
          : "border-white/15 text-slate-300 hover:bg-white/10"
      }`}
    >
      {label} <span className="text-xs opacity-70">{count}</span>
    </Link>
  );
}
