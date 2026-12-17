// 구매자 첫 화면: 위쪽 검색창, 아래 판매 중인 동작 카드 목록 (검색어가 있으면 검색 결과)

import { Suspense } from "react";
import RoleGate from "@/app/ui/role-gate";
import { normalizeQuery } from "@/lib/search";
import MotionList from "./ui/motion-list";
import SearchBox from "./ui/search-box";
import SearchResults from "./ui/search-results";

export default function BuyerPage({ searchParams }: PageProps<"/buyer">) {
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-8 px-6 py-10">
      <RoleGate role="buyer">
        <section className="flex flex-col gap-2">
          <p className="text-sm font-semibold text-blue-600">구매자 화면</p>
          <h1 className="text-2xl font-bold">로봇에 가르칠 동작을 찾아보세요</h1>
        </section>

        <Suspense fallback={<p className="text-zinc-500">불러오는 중…</p>}>
          <BuyerBody searchParams={searchParams} />
        </Suspense>
      </RoleGate>
    </main>
  );
}

// 주소의 검색어(?q=)를 읽어 검색 결과 또는 전체 목록을 보여 준다
async function BuyerBody({ searchParams }: { searchParams: PageProps<"/buyer">["searchParams"] }) {
  const query = normalizeQuery((await searchParams).q);

  return (
    <>
      {/* key: 추천 검색어·전체 목록 링크로 주소만 바뀌어도 검색창 글자를 새 검색어로 맞춘다 */}
      <SearchBox key={`검색창:${query ?? ""}`} defaultQuery={query ?? ""} />
      {query ? (
        <Suspense key={query} fallback={<p className="text-zinc-500">&ldquo;{query}&rdquo; 검색 중…</p>}>
          <SearchResults query={query} />
        </Suspense>
      ) : (
        <section className="flex flex-col gap-4">
          <h2 className="text-lg font-semibold">판매 중인 동작</h2>
          <Suspense fallback={<p className="text-zinc-500">동작 목록을 불러오는 중…</p>}>
            <MotionList />
          </Suspense>
        </section>
      )}
    </>
  );
}
