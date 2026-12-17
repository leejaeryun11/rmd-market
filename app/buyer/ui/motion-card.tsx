// 구매자 목록의 동작 카드 한 장: 누르면 상세 화면으로 간다

import Link from "next/link";
import type { BuyerMotion } from "@/lib/motion";
import { formatWon } from "@/lib/format";

export default function MotionCard({ motion }: { motion: BuyerMotion }) {
  return (
    <Link
      href={`/buyer/motions/${motion.id}`}
      className="flex flex-col gap-2 rounded-xl border border-zinc-200 bg-white p-5 text-zinc-900 transition hover:border-blue-600 hover:shadow-md dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100"
    >
      <span className="text-lg font-semibold">{motion.name}</span>
      <span className="line-clamp-2 text-sm text-zinc-600 dark:text-zinc-400">{motion.description}</span>
      <span className="flex flex-wrap gap-1">
        {motion.supportedRobots.map((robot) => (
          <span key={robot} className="rounded-full bg-zinc-100 px-2 py-0.5 text-xs dark:bg-zinc-800">
            {robot}
          </span>
        ))}
      </span>
      <span className="mt-auto pt-2 font-semibold text-blue-700 dark:text-blue-400">{formatWon(motion.price)}</span>
    </Link>
  );
}
