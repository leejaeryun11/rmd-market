// 구매자 화면 위쪽 검색창: 검색어를 주소(?q=)에 담아 같은 화면을 다시 연다

import Form from "next/form";

export default function SearchBox({ defaultQuery }: { defaultQuery: string }) {
  return (
    <Form action="/buyer" className="flex gap-2">
      <input
        name="q"
        defaultValue={defaultQuery}
        maxLength={100}
        placeholder='예: "컵 집기", "pick cup", "걷기"'
        aria-label="동작 검색어"
        className="flex-1 rounded-lg border border-zinc-300 bg-white px-4 py-3 text-base text-zinc-900 outline-none focus:border-blue-600"
      />
      <button
        type="submit"
        className="rounded-lg bg-blue-600 px-5 py-3 font-medium text-white hover:bg-blue-700"
      >
        검색
      </button>
    </Form>
  );
}
