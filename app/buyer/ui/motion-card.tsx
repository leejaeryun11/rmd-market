// 구매자 목록의 동작 카드 한 장: 누르면 상세 화면으로 간다

import Link from "next/link";
import type { BuyerMotion } from "@/lib/motion";
import { formatWon } from "@/lib/format";
import { SITE_LABEL } from "@/lib/sites";

// 카드마다 다른 네온 색. 같은 동작은 늘 같은 색이 되도록 아이디로 고른다
const ACCENTS = ["accent-cyan", "accent-violet", "accent-green", "accent-pink", "accent-blue"];
function accentOf(id: string): string {
  let sum = 0;
  for (const ch of id) sum += ch.charCodeAt(0);
  return ACCENTS[sum % ACCENTS.length];
}

export default function MotionCard({ motion }: { motion: BuyerMotion }) {
  return (
    <Link
      href={`/buyer/motions/${motion.id}`}
      className={`glass neon-top neon-hover ${accentOf(motion.id)} flex flex-col gap-2 rounded-xl p-5 text-slate-950`}
    >
      <span className="flex items-start justify-between gap-2">
        <span className="text-lg font-semibold">{motion.name}</span>
        {motion.site && (
          <span className="shrink-0 rounded-md bg-white/70 px-2 py-0.5 text-xs text-slate-800">{SITE_LABEL[motion.site]}</span>
        )}
      </span>
      <span className="line-clamp-2 text-sm text-slate-700">{motion.description}</span>
      <span className="flex flex-wrap gap-1">
        {motion.supportedRobots.map((robot) => (
          <span key={robot} className="rounded-full border border-black/[0.07] bg-white/50 px-2 py-0.5 text-xs text-slate-800">
            {robot}
          </span>
        ))}
      </span>
      <span className="eyebrow mt-auto pt-2 text-base tracking-normal">{formatWon(motion.price)}</span>
    </Link>
  );
}
