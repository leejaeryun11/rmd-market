"use client";

// 검수 대기 영상 하나: 원본 영상 보기, 승인, 사유를 넣어 반려

import { useState, useTransition } from "react";
import { formatDate } from "@/lib/format";
import type { ReviewMotion } from "@/lib/motion";
import { approveMotion, rejectMotion } from "../actions";

export default function ReviewCard({ motion }: { motion: ReviewMotion }) {
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function run(action: () => Promise<{ ok: true } | { ok: false; message: string }>) {
    setMessage(null);
    startTransition(async () => {
      const result = await action();
      if (!result.ok) setMessage(result.message);
    });
  }

  return (
    <article className="glass grid gap-5 rounded-xl p-5 md:grid-cols-[320px_1fr]">
      {motion.videoUrl ? (
        <video src={motion.videoUrl} controls preload="metadata" className="aspect-video w-full rounded-lg bg-black" />
      ) : (
        <div className="flex aspect-video items-center justify-center rounded-lg bg-white/50 text-sm text-slate-600">
          원본 영상이 없어요 (올린 지 30일이 지나 지워졌을 수 있어요)
        </div>
      )}

      <div className="flex flex-col gap-3">
        <div className="flex flex-col gap-1">
          <h2 className="text-lg font-semibold">{motion.name}</h2>
          <p className="text-sm text-slate-700">{motion.description}</p>
          <p className="text-xs text-slate-600">
            올린 사람 {motion.providerName} · {formatDate(motion.createdAt)}
          </p>
        </div>

        {rejecting ? (
          <div className="flex flex-col gap-2">
            <label className="flex flex-col gap-1 text-sm font-medium">
              반려 사유
              <textarea
                rows={2}
                maxLength={300}
                value={reason}
                disabled={pending}
                onChange={(e) => setReason(e.target.value)}
                placeholder="예: 동작 중간에 다른 사람이 앞을 가려요."
                className="rounded-lg input-glass px-3 py-2 outline-none font-normal"
              />
            </label>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={pending || !reason.trim()}
                onClick={() => run(() => rejectMotion(motion.id, reason))}
                className="rounded-lg bg-rose-500/80 px-4 py-2 text-sm font-medium text-white hover:bg-rose-500 disabled:opacity-50"
              >
                반려하기
              </button>
              <button
                type="button"
                disabled={pending}
                onClick={() => setRejecting(false)}
                className="rounded-lg border border-black/10 px-4 py-2 text-sm hover:bg-white/70"
              >
                취소
              </button>
            </div>
          </div>
        ) : (
          <div className="flex gap-2">
            <button
              type="button"
              disabled={pending}
              onClick={() => run(() => approveMotion(motion.id))}
              className="rounded-lg btn-neon px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
            >
              승인
            </button>
            <button
              type="button"
              disabled={pending}
              onClick={() => setRejecting(true)}
              className="rounded-lg border border-rose-600/40 px-4 py-2 text-sm font-medium text-rose-700 hover:bg-rose-500/10"
            >
              반려
            </button>
          </div>
        )}

        {pending && <p className="text-sm text-slate-600">처리 중…</p>}
        {message && (
          <p role="alert" className="text-sm text-rose-700">
            {message}
          </p>
        )}
      </div>
    </article>
  );
}
