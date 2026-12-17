"use client";

// 판매 승인 대기 동작 하나: 정형화 결과를 3D로 확인하고 가격·지원 로봇을 넣어 판매 승인

import { useState, useTransition } from "react";
import SkeletonViewer from "@/app/ui/skeleton-viewer";
import type { JointData } from "@/lib/joints";
import type { FormatMotion } from "@/lib/motion";
import { approveSale } from "../actions";

export default function SaleCard({ motion, joints }: { motion: FormatMotion; joints: JointData }) {
  const [price, setPrice] = useState("");
  const [robots, setRobots] = useState("휴머노이드");
  const [message, setMessage] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function submit() {
    setMessage(null);
    startTransition(async () => {
      const r = await approveSale(motion.id, price, robots);
      if (!r.ok) setMessage(r.message);
    });
  }

  return (
    <article className="grid gap-5 rounded-xl border border-zinc-200 p-5 md:grid-cols-2 dark:border-zinc-800">
      <SkeletonViewer joints={joints} />
      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          <h3 className="text-lg font-semibold">{motion.name}</h3>
          <p className="text-sm text-zinc-600 dark:text-zinc-400">{motion.description}</p>
          <p className="text-xs text-zinc-500">
            올린 사람 {motion.providerName} · {joints.frames.length}장면 · 초당 {joints.fps}장면
          </p>
        </div>
        <label className="flex flex-col gap-1 text-sm font-medium">
          가격 (원)
          <input
            inputMode="numeric"
            value={price}
            disabled={pending}
            onChange={(e) => setPrice(e.target.value)}
            placeholder="예: 30000"
            className="rounded-lg border border-zinc-300 px-3 py-2 font-normal dark:border-zinc-700 dark:bg-zinc-900"
          />
        </label>
        <label className="flex flex-col gap-1 text-sm font-medium">
          지원 로봇 (쉼표로 나눠 최대 5개)
          <input
            value={robots}
            disabled={pending}
            onChange={(e) => setRobots(e.target.value)}
            placeholder="예: 휴머노이드, 양팔 로봇"
            className="rounded-lg border border-zinc-300 px-3 py-2 font-normal dark:border-zinc-700 dark:bg-zinc-900"
          />
        </label>
        <button
          type="button"
          disabled={pending || !price.trim()}
          onClick={submit}
          className="self-start rounded-lg bg-green-600 px-4 py-2 text-sm font-medium text-white hover:bg-green-700 disabled:bg-zinc-300"
        >
          {pending ? "처리 중…" : "판매 승인"}
        </button>
        {message && (
          <p role="alert" className="text-sm text-red-600">
            {message}
          </p>
        )}
      </div>
    </article>
  );
}
