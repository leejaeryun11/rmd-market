"use client";

// 정형화 대기 영상 하나: 원본 영상 보기 → 정형화 실행 → 3D로 결과 확인 → 저장

import { useState, useTransition } from "react";
import SkeletonViewer from "@/app/ui/skeleton-viewer";
import { formatDate } from "@/lib/format";
import type { FormatResult } from "@/lib/formatting";
import type { FormatMotion } from "@/lib/motion";
import { saveFormatted } from "../actions";
import { extractJoints, PoseModelError } from "./extract-joints";
import RejectBox from "./reject-box";

type Phase =
  | { kind: "idle" }
  | { kind: "running"; progress: number }
  | { kind: "done"; result: FormatResult }
  | { kind: "error"; message: string };

export default function FormatCard({ motion }: { motion: FormatMotion }) {
  const [phase, setPhase] = useState<Phase>({ kind: "idle" });
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saving, startSaving] = useTransition();

  async function run() {
    if (!motion.videoUrl) return;
    setSaveError(null);
    setPhase({ kind: "running", progress: 0 });
    try {
      const result = await extractJoints(motion.videoUrl, (p) => setPhase({ kind: "running", progress: p }));
      setPhase({ kind: "done", result });
    } catch (err) {
      const message =
        err instanceof PoseModelError
          ? "AI 정형화 도구를 불러오지 못했어요. 잠시 후 다시 실행해 주세요."
          : err instanceof Error
            ? err.message
            : String(err);
      setPhase({ kind: "error", message });
    }
  }

  function save(result: FormatResult) {
    setSaveError(null);
    startSaving(async () => {
      const r = await saveFormatted(motion.id, result.joints);
      if (!r.ok) setSaveError(r.message);
    });
  }

  const running = phase.kind === "running";

  return (
    <article className="grid gap-5 rounded-xl border border-zinc-200 p-5 md:grid-cols-2 dark:border-zinc-800">
      <div className="flex flex-col gap-3">
        {motion.videoUrl ? (
          <video src={motion.videoUrl} controls preload="metadata" className="aspect-video w-full rounded-lg bg-black" />
        ) : (
          <div className="flex aspect-video items-center justify-center rounded-lg bg-zinc-100 text-sm text-zinc-500 dark:bg-zinc-900">
            원본 영상이 없어요 (올린 지 30일이 지나 지워졌을 수 있어요)
          </div>
        )}
        <div className="flex flex-col gap-1">
          <h3 className="text-lg font-semibold">{motion.name}</h3>
          <p className="text-sm text-zinc-600 dark:text-zinc-400">{motion.description}</p>
          <p className="text-xs text-zinc-500">
            올린 사람 {motion.providerName} · {formatDate(motion.createdAt)}
          </p>
        </div>
      </div>

      <div className="flex flex-col gap-3">
        {phase.kind === "done" ? (
          <>
            <SkeletonViewer joints={phase.result.joints} />
            <p className="text-sm text-zinc-600 dark:text-zinc-400">
              {phase.result.joints.frames.length}장면 · 초당 {phase.result.joints.fps}장면 · 사람을 찾은 장면{" "}
              {Math.round(phase.result.foundRatio * 100)}%
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={saving}
                onClick={() => save(phase.result)}
                className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:bg-zinc-300"
              >
                {saving ? "저장 중…" : "이 결과로 저장"}
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={run}
                className="rounded-lg border border-zinc-300 px-4 py-2 text-sm dark:border-zinc-700"
              >
                다시 실행
              </button>
            </div>
          </>
        ) : (
          <div className="flex flex-col gap-3">
            <p className="text-sm text-zinc-600 dark:text-zinc-400">
              영상에서 장면마다 33개 관절 좌표를 뽑아 표준 데이터로 만들어요. 영상 길이에 따라 1분쯤 걸릴 수 있어요.
            </p>
            <button
              type="button"
              disabled={running || !motion.videoUrl}
              onClick={run}
              className="self-start rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:bg-zinc-300"
            >
              정형화 실행
            </button>
            {running && (
              <div className="flex flex-col gap-2" aria-live="polite">
                <span className="text-sm text-zinc-600 dark:text-zinc-400">
                  {phase.progress === 0 ? "AI 정형화 준비 중…" : "관절 좌표를 뽑는 중…"} {Math.round(phase.progress * 100)}%
                </span>
                <div className="h-2 w-full overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800">
                  <div className="h-full bg-blue-600" style={{ width: `${Math.round(phase.progress * 100)}%` }} />
                </div>
              </div>
            )}
          </div>
        )}
        {phase.kind === "error" && (
          <p role="alert" className="text-sm text-red-600">
            {phase.message}
          </p>
        )}
        {saveError && (
          <p role="alert" className="text-sm text-red-600">
            {saveError}
          </p>
        )}
        {!running && !saving && (
          <div className="mt-auto border-t border-zinc-200 pt-3 dark:border-zinc-800">
            <RejectBox
              motionId={motion.id}
              hint={
                motion.videoUrl
                  ? "정형화할 수 없는 영상이면 사유를 넣어 반려해요."
                  : "원본 영상이 없어 정형화할 수 없어요. 사유를 넣어 반려해 주세요."
              }
            />
          </div>
        )}
      </div>
    </article>
  );
}
