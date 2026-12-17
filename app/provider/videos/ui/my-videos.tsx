"use client";

// 내 영상 목록: 처음 화면에서 넣은 이름으로 올린 영상을 찾아 상태와 반려 사유를 보여 준다

import Link from "next/link";
import { useEffect, useState } from "react";
import { useCurrentUser } from "@/lib/current-user";
import { formatDate } from "@/lib/format";
import { STATUS_LABEL, type MotionStatus, type ProviderMotion } from "@/lib/motion";
import { loadMyVideos } from "../actions";

const STATUS_COLOR: Record<MotionStatus, string> = {
  checked: "bg-white/5 text-slate-200",
  approved: "bg-cyan-400/15 text-cyan-300",
  formatted: "bg-cyan-400/15 text-cyan-300",
  on_sale: "bg-emerald-400/15 text-emerald-300",
  rejected: "bg-rose-500/15 text-rose-300",
};

export default function MyVideos() {
  const { user } = useCurrentUser();
  const name = user?.name ?? "";
  // 불러온 이름과 결과를 함께 보관해, 이름이 바뀌면 다시 불러오는 중으로 보이게 한다
  const [loaded, setLoaded] = useState<{ name: string; videos: ProviderMotion[] | null } | null>(null);

  useEffect(() => {
    let alive = true;
    loadMyVideos(name).then((videos) => {
      if (alive) setLoaded({ name, videos });
    });
    return () => {
      alive = false;
    };
  }, [name]);

  if (!loaded || loaded.name !== name) return <p className="text-slate-400">내 영상을 불러오는 중…</p>;
  if (loaded.videos === null) return <p className="text-rose-300">목록을 불러오지 못했어요. 잠시 후 다시 들어와 주세요.</p>;
  if (loaded.videos.length === 0) {
    return (
      <div className="flex flex-col items-start gap-3 rounded-xl border border-dashed border-white/15 p-6">
        <p className="text-slate-300">아직 올린 영상이 없어요.</p>
        <Link href="/provider/upload" className="rounded-lg btn-neon px-4 py-2 text-sm font-medium text-white">
          영상 올리기
        </Link>
      </div>
    );
  }

  return (
    <ul className="flex flex-col gap-3">
      {loaded.videos.map((v) => (
        <li key={v.id} className="glass flex flex-col gap-2 rounded-xl p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-semibold">{v.name}</span>
            <span className={`rounded-full px-3 py-1 text-xs font-medium ${STATUS_COLOR[v.status]}`}>
              {STATUS_LABEL[v.status]}
            </span>
          </div>
          <span className="text-xs text-slate-400">올린 날짜 {formatDate(v.createdAt)}</span>
          {v.status === "rejected" && v.rejectReason && (
            <p className="rounded-lg bg-rose-500/10 p-3 text-sm text-rose-200">
              반려 사유: {v.rejectReason}
            </p>
          )}
        </li>
      ))}
    </ul>
  );
}
