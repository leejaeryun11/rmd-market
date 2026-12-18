"use client";

// AI ① 모션 벡터 추출기: 승인된 영상 하나를 버튼 한 번으로 관절 벡터로 뽑아 저장까지 한다
// 원본 영상 불러오기 → AI 포즈 모델 준비 → 관절 벡터 추출 → 정리·표준화 → 저장

import { useState } from "react";
import { formatDate } from "@/lib/format";
import type { FormatMotion } from "@/lib/motion";
import { saveFormatted } from "../actions";
import { EXTRACT_STAGES, extractJoints, PoseModelError } from "./extract-joints";
import RejectBox from "./reject-box";
import StageTracker, { type TrackerState } from "./stage-tracker";

const SAVE_STAGE = EXTRACT_STAGES.length - 1;

export default function FormatCard({ motion }: { motion: FormatMotion }) {
  const [state, setState] = useState<TrackerState>("idle");
  const [stage, setStage] = useState(0);
  const [ratio, setRatio] = useState<number | undefined>(undefined);
  const [notes, setNotes] = useState<Record<number, string>>({});
  const [error, setError] = useState<string | null>(null);

  async function run() {
    if (!motion.videoUrl) return;
    setError(null);
    setNotes({});
    setState("running");
    let at = 0;
    try {
      const result = await extractJoints(motion.videoUrl, (s, r) => {
        at = s;
        setStage(s);
        setRatio(s === 2 ? r : undefined);
      });
      const { frames, fps } = result.joints;
      setNotes({
        2: `${frames.length}장면 × 관절 33개 = 벡터 ${(frames.length * 33).toLocaleString()}개 (초당 ${fps}장면)`,
        3: `사람을 찾은 장면 ${Math.round(result.foundRatio * 100)}% · 빈 장면 채움 · 떨림 줄임 · 바닥 y=0`,
      });
      at = SAVE_STAGE;
      setStage(SAVE_STAGE);
      setRatio(undefined);
      const saved = await saveFormatted(motion.id, result.joints);
      if (!saved.ok) throw new Error(saved.message);
      // 저장되면 화면이 새로 고쳐져 이 영상은 AI ② 변환 대기로 넘어간다
      setState("done");
    } catch (err) {
      setStage(at);
      setState("error");
      setError(
        err instanceof PoseModelError
          ? "AI 포즈 모델을 불러오지 못했어요. 잠시 후 다시 실행해 주세요."
          : err instanceof Error
            ? err.message
            : String(err),
      );
    }
  }

  const running = state === "running";

  return (
    <article className="glass grid gap-5 rounded-xl p-5 md:grid-cols-2">
      <div className="flex flex-col gap-3">
        {motion.videoUrl ? (
          <video src={motion.videoUrl} controls preload="metadata" className="aspect-video w-full rounded-lg bg-black" />
        ) : (
          <div className="flex aspect-video items-center justify-center rounded-lg bg-white/50 text-sm text-slate-600">
            원본 영상이 없어요 (올린 지 30일이 지나 지워졌을 수 있어요)
          </div>
        )}
        <div className="flex flex-col gap-1">
          <h3 className="text-lg font-semibold">{motion.name}</h3>
          <p className="text-sm text-slate-700">{motion.description}</p>
          <p className="text-xs text-slate-600">
            올린 사람 {motion.providerName} · {formatDate(motion.createdAt)}
          </p>
        </div>
      </div>

      <div className="flex flex-col gap-3">
        <button
          type="button"
          disabled={running || state === "done" || !motion.videoUrl}
          onClick={run}
          className="rounded-lg btn-neon px-4 py-3 text-sm font-semibold text-white disabled:opacity-50"
        >
          {running ? "AI ① 추출 중…" : state === "done" ? "추출 완료 ✓" : state === "error" ? "↻ 다시 원터치 추출" : "▶ 원터치 벡터 추출"}
        </button>
        <StageTracker stages={EXTRACT_STAGES} current={stage} state={state} ratio={ratio} notes={notes} />
        {error && (
          <p role="alert" className="text-sm text-rose-700">
            {error}
          </p>
        )}
        {!running && state !== "done" && (
          <div className="mt-auto border-t border-black/[0.07] pt-3">
            <RejectBox
              motionId={motion.id}
              hint={
                motion.videoUrl
                  ? "벡터를 뽑을 수 없는 영상이면 사유를 넣어 반려해요."
                  : "원본 영상이 없어 벡터를 뽑을 수 없어요. 사유를 넣어 반려해 주세요."
              }
            />
          </div>
        )}
      </div>
    </article>
  );
}
