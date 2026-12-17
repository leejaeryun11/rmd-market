// 검색 결과 목록 (서버에서 Claude에게 물어 고른 동작만 보여 준다)

import Link from "next/link";
import { searchMotions } from "@/lib/server/search";
import MotionCard from "./motion-card";

export default async function SearchResults({ query }: { query: string }) {
  const result = await searchMotions(query);

  return (
    <section className="flex flex-col gap-4">
      <div className="flex items-baseline justify-between gap-4">
        <h2 className="text-lg font-semibold">&ldquo;{query}&rdquo; 검색 결과</h2>
        <Link href="/buyer" className="text-sm text-blue-600 hover:underline">
          전체 목록 보기
        </Link>
      </div>

      {!result.ok ? (
        <p className="rounded-lg bg-red-50 px-4 py-3 text-red-700 dark:bg-red-950 dark:text-red-300">
          {result.message}
        </p>
      ) : result.motions.length === 0 ? (
        <p className="rounded-lg bg-zinc-100 px-4 py-6 text-center text-zinc-600 dark:bg-zinc-900 dark:text-zinc-400">
          찾는 동작이 없습니다
        </p>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {result.motions.map((m) => (
            <MotionCard key={m.id} motion={m} />
          ))}
        </div>
      )}
    </section>
  );
}
