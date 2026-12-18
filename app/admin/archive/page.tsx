// 운영자: 원본 영상 보관함 — 영상 제공자가 올린 실제 원본 영상을 모아 보고, 내려받고, 영구 보관을 정한다
// 원본은 운영자만 본다 (구매자에게는 절대 보이지 않는다, PRD 7번)

import Link from "next/link";
import { Suspense } from "react";
import RoleGate from "@/app/ui/role-gate";
import NotAdmin from "@/app/admin/ui/not-admin";
import { isAdminRequest } from "@/lib/server/role";
import { getArchive } from "@/lib/server/catalog";
import { RETENTION_DAYS } from "@/lib/retention";
import ArchiveCard from "./ui/archive-card";

export default function ArchivePage() {
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-8 px-6 py-10">
      <RoleGate role="admin">
        <section className="flex flex-col gap-2">
          <Link href="/admin" className="text-sm text-slate-600 hover:underline">
            ← 운영자 화면
          </Link>
          <p className="eyebrow">원본 영상 보관함</p>
          <h1 className="text-2xl font-bold text-neon sm:text-3xl">영상 제공자가 올린 실제 원본</h1>
          <p className="text-sm text-slate-700">
            원본은 올린 지 {RETENTION_DAYS}일이 지나면 자동으로 지워져요. 계속 남겨야 하는 영상은 <b>영구 보관</b>을 켜 주세요.
            원본은 운영자만 볼 수 있고 구매자에게는 보이지 않아요.
          </p>
        </section>
        <Suspense fallback={<p className="text-slate-600">보관함을 불러오는 중…</p>}>
          <Body />
        </Suspense>
      </RoleGate>
    </main>
  );
}

async function Body() {
  if (!(await isAdminRequest())) return <NotAdmin />;
  const items = await getArchive();
  const withVideo = items.filter((i) => i.hasVideo);
  const kept = items.filter((i) => i.keepOriginal && i.hasVideo).length;
  return (
    <>
      <section className="grid gap-3 sm:grid-cols-3">
        <Stat label="원본이 남아 있는 영상" value={`${withVideo.length}개`} />
        <Stat label="영구 보관" value={`${kept}개`} />
        <Stat label="원본이 지워진 영상" value={`${items.length - withVideo.length}개`} />
      </section>
      {items.length === 0 ? (
        <p className="rounded-xl border border-dashed border-black/10 p-6 text-slate-600">아직 올라온 영상이 없어요.</p>
      ) : (
        <section className="grid gap-4 md:grid-cols-2">
          {items.map((item) => (
            <ArchiveCard key={item.id} item={item} />
          ))}
        </section>
      )}
    </>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="glass rounded-xl p-4">
      <p className="text-xs text-slate-600">{label}</p>
      <p className="text-2xl font-semibold">{value}</p>
    </div>
  );
}
