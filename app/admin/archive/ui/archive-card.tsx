"use client";

// 원본 영상 하나: 재생, 내려받기, 영구 보관 켜기·끄기, 자동 삭제까지 남은 날

import { useTransition, useState } from "react";
import { formatDate } from "@/lib/format";
import { STATUS_LABEL } from "@/lib/motion";
import type { ArchiveItem } from "@/lib/server/catalog";
import { setKeepOriginal } from "../actions";

export default function ArchiveCard({ item }: { item: ArchiveItem }) {
  const [pending, start] = useTransition();
  const [message, setMessage] = useState<string | null>(null);

  function toggle() {
    setMessage(null);
    start(async () => {
      const r = await setKeepOriginal(item.id, !item.keepOriginal);
      if (!r.ok) setMessage(r.message);
    });
  }

  return (
    <article className="glass flex flex-col gap-3 rounded-xl p-4">
      {item.videoUrl ? (
        <video src={item.videoUrl} controls preload="metadata" className="aspect-video w-full rounded-lg bg-black" />
      ) : (
        <div className="flex aspect-video items-center justify-center rounded-lg bg-white/50 text-sm text-slate-600">
          원본 영상이 지워졌어요 (보관 기간이 지났거나 삭제됨)
        </div>
      )}
      <div className="flex flex-col gap-1">
        <h3 className="font-semibold">{item.name}</h3>
        <p className="text-xs text-slate-600">
          올린 사람 {item.providerName} · {formatDate(item.createdAt)} · {STATUS_LABEL[item.status]}
        </p>
      </div>
      {item.hasVideo && (
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={pending}
            onClick={toggle}
            className={`rounded-lg px-3 py-1.5 text-sm font-medium disabled:opacity-50 ${
              item.keepOriginal ? "bg-emerald-500/15 text-emerald-700 ring-1 ring-emerald-600/30" : "btn-neon"
            }`}
          >
            {item.keepOriginal ? "✓ 영구 보관 중 (끄기)" : "영구 보관하기"}
          </button>
          {item.downloadUrl && (
            <a href={item.downloadUrl} className="rounded-lg border border-black/10 px-3 py-1.5 text-sm hover:bg-white/80">
              원본 내려받기
            </a>
          )}
          <span className="text-xs text-slate-600">
            {item.keepOriginal ? "자동 삭제되지 않아요" : `자동 삭제까지 ${item.daysLeft}일`}
          </span>
        </div>
      )}
      {message && (
        <p role="alert" className="text-sm text-rose-700">
          {message}
        </p>
      )}
    </article>
  );
}
