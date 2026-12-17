"use client";

// 내 영상 목록: 처음 화면에서 넣은 이름으로 올린 영상을 찾아 상태와 반려 사유를 보여 준다

import Link from "next/link";
import { useEffect, useState } from "react";
import { useCurrentUser } from "@/lib/current-user";
import { formatDate } from "@/lib/format";
import { STATUS_LABEL, type MotionStatus, type ProviderMotion } from "@/lib/motion";
import { loadMyVideos } from "../actions";

const STATUS_COLOR: Record<MotionStatus, string> = {
  checked: "bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300",
  approved: "bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300",
  formatted: "bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300",
  on_sale: "bg-green-100 text-green-700 dark:bg-green-950 dark:text-green-300",
  rejected: "bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300",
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

  if (!loaded || loaded.name !== name) return <p className="text-zinc-500">내 영상을 불러오는 중…</p>;
  if (loaded.videos === null) return <p className="text-red-600">목록을 불러오지 못했어요. 잠시 후 다시 들어와 주세요.</p>;
  if (loaded.videos.length === 0) {
    return (
      <div className="flex flex-col items-start gap-3 rounded-xl border border-dashed border-zinc-300 p-6 dark:border-zinc-700">
        <p className="text-zinc-600 dark:text-zinc-400">아직 올린 영상이 없어요.</p>
        <Link href="/provider/upload" className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700">
          영상 올리기
        </Link>
      </div>
    );
  }

  return (
    <ul className="flex flex-col gap-3">
      {loaded.videos.map((v) => (
        <li key={v.id} className="flex flex-col gap-2 rounded-xl border border-zinc-200 p-4 dark:border-zinc-800">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-semibold">{v.name}</span>
            <span className={`rounded-full px-3 py-1 text-xs font-medium ${STATUS_COLOR[v.status]}`}>
              {STATUS_LABEL[v.status]}
            </span>
          </div>
          <span className="text-xs text-zinc-500">올린 날짜 {formatDate(v.createdAt)}</span>
          {v.status === "rejected" && v.rejectReason && (
            <p className="rounded-lg bg-red-50 p-3 text-sm text-red-800 dark:bg-red-950 dark:text-red-200">
              반려 사유: {v.rejectReason}
            </p>
          )}
        </li>
      ))}
    </ul>
  );
}
