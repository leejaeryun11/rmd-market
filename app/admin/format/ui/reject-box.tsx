"use client";

// 정형화 화면의 반려 버튼: 원본이 지워졌거나 결과를 쓸 수 없을 때 사유를 넣어 반려한다

import { useState, useTransition } from "react";
import { rejectInFormat } from "../actions";

export default function RejectBox({ motionId, hint }: { motionId: string; hint?: string }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function submit() {
    setMessage(null);
    startTransition(async () => {
      const r = await rejectInFormat(motionId, reason);
      if (!r.ok) setMessage(r.message);
    });
  }

  if (!open) {
    return (
      <div className="flex flex-col gap-1">
        {hint && <p className="text-xs text-zinc-500">{hint}</p>}
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="self-start rounded-lg border border-red-300 px-4 py-2 text-sm font-medium text-red-600 hover:bg-red-50 dark:border-red-800 dark:hover:bg-red-950"
        >
          반려
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      <label className="flex flex-col gap-1 text-sm font-medium">
        반려 사유
        <textarea
          rows={2}
          maxLength={300}
          value={reason}
          disabled={pending}
          onChange={(e) => setReason(e.target.value)}
          placeholder="예: 원본 영상이 30일이 지나 지워졌어요. 다시 올려 주세요."
          className="rounded-lg border border-zinc-300 px-3 py-2 font-normal dark:border-zinc-700 dark:bg-zinc-900"
        />
      </label>
      <div className="flex gap-2">
        <button
          type="button"
          disabled={pending || !reason.trim()}
          onClick={submit}
          className="rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700 disabled:bg-zinc-300 dark:disabled:bg-zinc-700"
        >
          {pending ? "처리 중…" : "반려하기"}
        </button>
        <button
          type="button"
          disabled={pending}
          onClick={() => setOpen(false)}
          className="rounded-lg border border-zinc-300 px-4 py-2 text-sm dark:border-zinc-700"
        >
          취소
        </button>
      </div>
      {message && (
        <p role="alert" className="text-sm text-red-600">
          {message}
        </p>
      )}
    </div>
  );
}
