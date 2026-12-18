"use client";

// AI ② 로봇 학습 데이터 변환기 + 판매 승인
// 관절 벡터를 버튼 한 번으로 로봇 학습 데이터로 바꾸고(움직임 데이터 → 학습 에피소드 → 품질 검사 → 현장 분류),
// 변환을 마치면 운영자가 3D로 확인하고 현장·가격·지원 로봇을 넣어 판매 승인한다 (PRD: 운영자가 승인해야 판매)

import { useState, useTransition } from "react";
import SkeletonViewer from "@/app/ui/skeleton-viewer";
import type { JointData } from "@/lib/joints";
import type { FormatMotion } from "@/lib/motion";
import { buildMotionDataset } from "@/lib/motion-dataset";
import { buildEpisode, checkQuality, STATE_NAMES, type QualityCheck } from "@/lib/robot-training";
import { sceneKeyFor } from "@/lib/scenes";
import { SITE_LABEL, SITES, type Site } from "@/lib/sites";
import { approveSale, convertToRobotData, redoFormat } from "../actions";
import RejectBox from "./reject-box";
import StageTracker, { type TrackerState } from "./stage-tracker";

export const CONVERT_STAGES = [
  { title: "관절 벡터 불러오기", detail: "저장된 장면별 관절 33개 벡터를 읽어요" },
  { title: "움직임 데이터 계산", detail: "몸 위치 · 관절 회전 · 손 · 중심 이동 · 시간 · 신뢰도 · 발 디딤 이벤트" },
  { title: "학습 에피소드 만들기", detail: `지금 자세(관찰값)와 다음 목표 자세(행동값) ${STATE_NAMES.length}개씩 + 정규화 통계` },
  { title: "품질 검사", detail: "길이 · 값 이상 · 몸 크기 · 관절 튐 · 추정 신뢰도" },
  { title: "현장 분류 AI · 저장", detail: "가정 · 공장 · 병원 · 공통 동작 중 하나로 나누고 저장해요" },
] as const;

// 계산이 아주 빨라 단계가 눈에 보이도록 단계마다 잠깐 멈춘다 (화면 표시용)
const STEP_PAUSE_MS = 350;
const pause = () => new Promise((r) => setTimeout(r, STEP_PAUSE_MS));

export default function SaleCard({ motion, joints }: { motion: FormatMotion; joints: JointData }) {
  const converted = motion.converted;
  const [state, setState] = useState<TrackerState>(converted ? "done" : "idle");
  const [stage, setStage] = useState(0);
  const [notes, setNotes] = useState<Record<number, string>>(() => (converted ? doneNotes(motion) : {}));
  const [failedChecks, setFailedChecks] = useState<QualityCheck[] | null>(null);
  const [price, setPrice] = useState("");
  const [robots, setRobots] = useState("휴머노이드");
  const [site, setSite] = useState<Site | "">(motion.site ?? "");
  const [message, setMessage] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  async function convert() {
    setMessage(null);
    setFailedChecks(null);
    setState("running");
    const n: Record<number, string> = {};
    let at = 0;
    try {
      setStage(0);
      await pause();
      n[0] = `${joints.frames.length}장면 × 관절 33개 · 초당 ${joints.fps}장면`;
      setNotes({ ...n });

      at = 1;
      setStage(1);
      const ds = buildMotionDataset(joints);
      await pause();
      n[1] = `이동 ${ds.rootMotion.distance.toFixed(2)}m · 발 디딤 ${ds.events.length}번 · 관절 회전 10곳`;
      setNotes({ ...n });

      at = 2;
      setStage(2);
      const episode = buildEpisode(joints, ds);
      await pause();
      n[2] = `관찰값·행동값 ${episode.length}쌍 × ${episode.stateNames.length}개 값 + 평균·표준편차`;
      setNotes({ ...n });

      at = 3;
      setStage(3);
      const quality = checkQuality(joints, ds, episode);
      await pause();
      if (!quality.passed) {
        setFailedChecks(quality.checks);
        throw new Error("품질 검사를 통과하지 못했어요. 다시 추출하거나 반려해 주세요.");
      }
      n[3] = `${quality.checks.length}가지 검사 모두 통과`;
      setNotes({ ...n });

      // 서버가 저장된 벡터로 다시 계산·검사한 뒤 현장을 나누고 저장한다
      at = 4;
      setStage(4);
      const r = await convertToRobotData(motion.id);
      if (!r.ok) {
        if (r.checks) setFailedChecks(r.checks);
        throw new Error(r.message);
      }
      n[4] = `${SITE_LABEL[r.site]} · ${r.byAi ? "AI 분류" : "낱말 규칙"}${r.siteReason ? ` — ${r.siteReason}` : ""}`;
      setNotes({ ...n });
      setSite(r.site);
      setState("done");
    } catch (err) {
      setStage(at);
      setState("error");
      setMessage(err instanceof Error ? err.message : String(err));
    }
  }

  function run(action: () => Promise<{ ok: true } | { ok: false; message: string }>) {
    setMessage(null);
    startTransition(async () => {
      const r = await action();
      if (!r.ok) setMessage(r.message);
    });
  }

  const running = state === "running";
  const ready = state === "done";

  return (
    <article className="glass grid gap-5 rounded-xl p-5 md:grid-cols-2">
      <div className="flex flex-col gap-3">
        <SkeletonViewer joints={joints} sceneKey={sceneKeyFor(motion.name, motion.description, site || null)} />
        <div className="flex flex-col gap-1">
          <h3 className="text-lg font-semibold">{motion.name}</h3>
          <p className="text-sm text-slate-700">{motion.description}</p>
          <p className="text-xs text-slate-600">
            올린 사람 {motion.providerName} · {joints.frames.length}장면 · 초당 {joints.fps}장면
          </p>
        </div>
      </div>

      <div className="flex flex-col gap-4">
        {!ready && (
          <button
            type="button"
            disabled={running || pending}
            onClick={convert}
            className="rounded-lg btn-neon px-4 py-3 text-sm font-semibold text-white disabled:opacity-50"
          >
            {running ? "AI ② 변환 중…" : state === "error" ? "↻ 다시 원터치 변환" : "▶ 원터치 로봇 데이터 변환"}
          </button>
        )}
        <StageTracker stages={CONVERT_STAGES} current={stage} state={state} notes={notes} />

        {(failedChecks || (ready && converted)) && (
          <ul className="grid gap-1 text-xs">
            {(failedChecks ?? converted?.quality.checks ?? []).map((c) => (
              <li key={c.label} className={c.ok ? "text-emerald-700" : "text-rose-700"}>
                {c.ok ? "✓" : "✕"} {c.label} — {c.detail}
              </li>
            ))}
          </ul>
        )}

        {ready && (
          <div className="flex flex-col gap-3 border-t border-black/[0.07] pt-4">
            <p className="text-sm font-semibold">판매 승인</p>
            <fieldset className="flex flex-col gap-1 text-sm font-medium" disabled={pending}>
              <legend className="mb-1">현장</legend>
              <div className="flex flex-wrap gap-2">
                {SITES.map((s) => (
                  <label
                    key={s}
                    className={`cursor-pointer rounded-full border px-3 py-1 text-xs ${
                      site === s ? "border-cyan-700/60 bg-cyan-600/15 text-cyan-900" : "border-black/10 text-slate-700"
                    }`}
                  >
                    <input
                      type="radio"
                      name={`site-${motion.id}`}
                      value={s}
                      checked={site === s}
                      onChange={() => setSite(s)}
                      className="sr-only"
                    />
                    {SITE_LABEL[s]}
                  </label>
                ))}
              </div>
            </fieldset>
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
              disabled={pending || !price.trim() || !site}
              onClick={() => run(() => approveSale(motion.id, price, robots, site))}
              className="self-start rounded-lg bg-emerald-500/80 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-500 disabled:opacity-50"
            >
              {pending ? "처리 중…" : "판매 승인"}
            </button>
          </div>
        )}

        {message && (
          <p role="alert" className="text-sm text-rose-700">
            {message}
          </p>
        )}
        {!running && (
          <div className="mt-auto flex flex-col gap-3 border-t border-black/[0.07] pt-3">
            <p className="text-xs text-slate-600">결과가 이상하면 AI ①로 다시 추출하거나, 쓸 수 없는 영상이면 반려해요.</p>
            <button
              type="button"
              disabled={pending}
              onClick={() => run(() => redoFormat(motion.id))}
              className="self-start rounded-lg border border-black/10 px-4 py-2 text-sm hover:bg-white/70"
            >
              벡터 다시 추출
            </button>
            <RejectBox motionId={motion.id} />
          </div>
        )}
      </div>
    </article>
  );
}

// 이미 변환을 마친 동작: 저장된 결과로 단계별 한 줄을 채운다
function doneNotes(motion: FormatMotion): Record<number, string> {
  const c = motion.converted;
  if (!c) return {};
  return {
    0: `${c.length}장면 × 관절 33개`,
    1: `발 디딤 이벤트 ${c.events}번 · 관절 회전 10곳`,
    2: `관찰값·행동값 ${c.length}쌍 × ${c.stateCount}개 값`,
    3: c.quality.passed ? `${c.quality.checks.length}가지 검사 모두 통과` : "통과하지 못한 검사가 있어요",
    4: motion.site ? `${SITE_LABEL[motion.site]}로 분류됨` : "현장을 골라 주세요",
  };
}
