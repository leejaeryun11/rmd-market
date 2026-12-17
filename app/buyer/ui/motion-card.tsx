// 구매자 목록의 동작 카드 한 장: 누르면 상세 화면으로 간다

import Link from "next/link";
import type { BuyerMotion } from "@/lib/motion";
import { formatWon } from "@/lib/format";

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
      className={`glass neon-top neon-hover ${accentOf(motion.id)} flex flex-col gap-2 rounded-xl p-5 text-slate-50`}
    >
      <span className="text-lg font-semibold">{motion.name}</span>
      <span className="line-clamp-2 text-sm text-slate-300">{motion.description}</span>
      <span className="flex flex-wrap gap-1">
        {motion.supportedRobots.map((robot) => (
          <span key={robot} className="rounded-full border border-white/10 bg-white/5 px-2 py-0.5 text-xs text-slate-200">
            {robot}
          </span>
        ))}
      </span>
      <span className="eyebrow mt-auto pt-2 text-base tracking-normal">{formatWon(motion.price)}</span>
    </Link>
  );
}
