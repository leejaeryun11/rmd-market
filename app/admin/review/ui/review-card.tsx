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
    <article className="grid gap-5 rounded-xl border border-zinc-200 p-5 md:grid-cols-[320px_1fr] dark:border-zinc-800">
      {motion.videoUrl ? (
        <video src={motion.videoUrl} controls preload="metadata" className="aspect-video w-full rounded-lg bg-black" />
      ) : (
        <div className="flex aspect-video items-center justify-center rounded-lg bg-zinc-100 text-sm text-zinc-500 dark:bg-zinc-900">
          원본 영상이 없어요 (올린 지 30일이 지나 지워졌을 수 있어요)
        </div>
      )}

      <div className="flex flex-col gap-3">
        <div className="flex flex-col gap-1">
          <h2 className="text-lg font-semibold">{motion.name}</h2>
          <p className="text-sm text-zinc-600 dark:text-zinc-400">{motion.description}</p>
          <p className="text-xs text-zinc-500">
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
                className="rounded-lg border border-zinc-300 px-3 py-2 font-normal dark:border-zinc-700 dark:bg-zinc-900"
              />
            </label>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={pending || !reason.trim()}
                onClick={() => run(() => rejectMotion(motion.id, reason))}
                className="rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700 disabled:bg-zinc-300 dark:disabled:bg-zinc-700"
              >
                반려하기
              </button>
              <button
                type="button"
                disabled={pending}
                onClick={() => setRejecting(false)}
                className="rounded-lg border border-zinc-300 px-4 py-2 text-sm dark:border-zinc-700"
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
              className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:bg-zinc-300"
            >
              승인
            </button>
            <button
              type="button"
              disabled={pending}
              onClick={() => setRejecting(true)}
              className="rounded-lg border border-red-300 px-4 py-2 text-sm font-medium text-red-600 hover:bg-red-50 dark:border-red-800 dark:hover:bg-red-950"
            >
              반려
            </button>
          </div>
        )}

        {pending && <p className="text-sm text-zinc-500">처리 중…</p>}
        {message && (
          <p role="alert" className="text-sm text-red-600">
            {message}
          </p>
        )}
      </div>
    </article>
  );
}
