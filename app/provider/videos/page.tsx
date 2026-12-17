// 영상 제공자: 내 영상 목록 (상태와 반려 사유)

import Link from "next/link";
import RoleGate from "@/app/ui/role-gate";
import MyVideos from "./ui/my-videos";

export default function MyVideosPage() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-8 px-6 py-10">
      <RoleGate role="provider">
        <section className="flex flex-col gap-2">
          <Link href="/provider" className="text-sm text-zinc-500 hover:underline">
            ← 영상 제공자 화면
          </Link>
          <p className="text-sm font-semibold text-blue-600">내 영상</p>
          <h1 className="text-2xl font-bold">올린 영상의 검수 상태</h1>
        </section>
        <MyVideos />
      </RoleGate>
    </main>
  );
}
