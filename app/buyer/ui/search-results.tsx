// 검색 결과 목록 (서버에서 OpenAI에게 물어 고른 동작만 보여 준다)

import Link from "next/link";
import { getBuyerMotions } from "@/lib/server/motions";
import { searchMotions } from "@/lib/server/search";
import MotionCard from "./motion-card";

export default async function SearchResults({ query }: { query: string }) {
  const result = await searchMotions(query);

  return (
    <section className="flex flex-col gap-4">
      <div className="flex items-baseline justify-between gap-4">
        <h2 className="text-lg font-semibold">&ldquo;{query}&rdquo; 검색 결과</h2>
        <Link href="/buyer" className="text-sm text-cyan-700 hover:underline">
          전체 목록 보기
        </Link>
      </div>

      {!result.ok ? (
        <p className="rounded-lg bg-rose-500/10 px-4 py-3 text-rose-700">
          {result.message}
        </p>
      ) : result.motions.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-lg bg-white/50 px-4 py-6 text-center text-slate-700">
          <p>찾는 동작이 없습니다</p>
          <Suggestions />
        </div>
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

// 결과가 없을 때 다음에 해 볼 검색어로, 지금 판매 중인 동작 이름 몇 개를 눌러 볼 수 있게 보여 준다
const SUGGESTION_COUNT = 4;

async function Suggestions() {
  const names = (await getBuyerMotions()).slice(0, SUGGESTION_COUNT).map((m) => m.name);
  if (names.length === 0) return null;

  return (
    <div className="flex flex-col items-center gap-2">
      <p className="text-sm">지금 판매 중인 동작으로 찾아보세요</p>
      <div className="flex flex-wrap justify-center gap-2">
        {names.map((name) => (
          <Link
            key={name}
            href={`/buyer?q=${encodeURIComponent(name)}`}
            className="rounded-full border border-black/10 bg-white/50 px-3 py-1 text-sm text-slate-900 hover:border-cyan-600/60 hover:text-cyan-800"
          >
            {name}
          </Link>
        ))}
      </div>
    </div>
  );
}
