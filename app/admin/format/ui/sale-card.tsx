"use client";

// 판매 승인 대기 동작 하나: 정형화 결과를 3D로 확인하고 가격·지원 로봇을 넣어 판매 승인

import { useState, useTransition } from "react";
import SkeletonViewer from "@/app/ui/skeleton-viewer";
import type { JointData } from "@/lib/joints";
import type { FormatMotion } from "@/lib/motion";
import { approveSale, redoFormat } from "../actions";
import RejectBox from "./reject-box";

export default function SaleCard({ motion, joints }: { motion: FormatMotion; joints: JointData }) {
  const [price, setPrice] = useState("");
  const [robots, setRobots] = useState("휴머노이드");
  const [message, setMessage] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function run(action: () => Promise<{ ok: true } | { ok: false; message: string }>) {
    setMessage(null);
    startTransition(async () => {
      const r = await action();
      if (!r.ok) setMessage(r.message);
    });
  }

  return (
    <article className="glass grid gap-5 rounded-xl p-5 md:grid-cols-2">
      <SkeletonViewer joints={joints} />
      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          <h3 className="text-lg font-semibold">{motion.name}</h3>
          <p className="text-sm text-slate-300">{motion.description}</p>
          <p className="text-xs text-slate-400">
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
            className="rounded-lg input-glass px-3 py-2 outline-none font-normal"
          />
        </label>
        <label className="flex flex-col gap-1 text-sm font-medium">
          지원 로봇 (쉼표로 나눠 최대 5개)
          <input
            value={robots}
            disabled={pending}
            onChange={(e) => setRobots(e.target.value)}
            placeholder="예: 휴머노이드, 양팔 로봇"
            className="rounded-lg input-glass px-3 py-2 outline-none font-normal"
          />
        </label>
        <button
          type="button"
          disabled={pending || !price.trim()}
          onClick={() => run(() => approveSale(motion.id, price, robots))}
          className="self-start rounded-lg bg-emerald-500/80 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-500 disabled:opacity-50"
        >
          {pending ? "처리 중…" : "판매 승인"}
        </button>
        {message && (
          <p role="alert" className="text-sm text-rose-300">
            {message}
          </p>
        )}
        <div className="mt-auto flex flex-col gap-3 border-t border-white/10 pt-3">
          <p className="text-xs text-slate-400">결과가 이상하면 다시 정형화하거나, 쓸 수 없는 영상이면 반려해요.</p>
          <button
            type="button"
            disabled={pending}
            onClick={() => run(() => redoFormat(motion.id))}
            className="self-start rounded-lg border border-white/15 px-4 py-2 text-sm hover:bg-white/10"
          >
            다시 정형화
          </button>
          <RejectBox motionId={motion.id} />
        </div>
      </div>
    </article>
  );
}
