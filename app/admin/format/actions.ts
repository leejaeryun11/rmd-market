"use server";

// 운영자 정형화·판매 등록 서버 함수 (PLAN 작업 9)
// AI가 정형화한 결과는 운영자가 3D로 확인하고 가격을 넣어 승인해야만 판매 목록에 올라간다 (PRD 원칙)
// 모든 함수는 운영자 역할로 들어온 요청만 처리한다 (lib/server/role.ts)

import { refresh } from "next/cache";
import { isJointData } from "@/lib/joints";
import { parsePrice, parseRobots, type MotionStatus } from "@/lib/motion";
import { convertForRobot, type QualityCheck } from "@/lib/robot-training";
import { isSite, SITE_LABEL, type Site } from "@/lib/sites";
import { ADMIN_ONLY_MESSAGE, isAdminRequest } from "@/lib/server/role";
import { classifySite } from "@/lib/server/site-ai";
import { getSupabase } from "@/lib/server/supabase";

type Result = { ok: true } | { ok: false; message: string };

const ID_PATTERN = /^[0-9a-f-]{36}$/i;
// 60초 영상을 1초에 15장면으로 뽑으면 900장면. 여유를 두고 상한을 정한다
const MAX_FRAMES = 1200;

// 정해진 상태인 영상만 바꾼다. 이미 다른 상태로 넘어갔으면 알려 준다
// needDataset: 로봇 학습 데이터 변환을 마친 영상만 바꾼다 (판매 승인)
async function updateWhen(
  id: string,
  from: MotionStatus[],
  values: Record<string, unknown>,
  needDataset = false,
): Promise<Result> {
  if (typeof id !== "string" || !ID_PATTERN.test(id)) return { ok: false, message: "잘못된 영상이에요." };
  let query = getSupabase().from("motions").update(values).eq("id", id).in("status", from);
  if (needDataset) query = query.not("dataset", "is", null);
  const { data, error } = await query.select("id");
  if (error) {
    console.error("정형화·판매 처리 실패:", error.message);
    return { ok: false, message: "저장하지 못했어요. 잠시 후 다시 해 주세요." };
  }
  if (!data || data.length === 0) return { ok: false, message: "이미 처리된 영상이에요. 화면을 새로 고쳐 주세요." };
  refresh();
  return { ok: true };
}

// AI ① 모션 벡터 추출기의 마지막 단계: 장면별 33개 관절 벡터를 저장한다 → 벡터 추출 완료
export async function saveFormatted(id: string, joints: unknown): Promise<Result> {
  if (!(await isAdminRequest())) return { ok: false, message: ADMIN_ONLY_MESSAGE };
  if (!isJointData(joints) || joints.frames.length > MAX_FRAMES) {
    return { ok: false, message: "정형화 결과 형식이 맞지 않아요. 다시 실행해 주세요." };
  }
  return updateWhen(id, ["approved"], { status: "formatted", joints, dataset: null, site: null });
}

export type ConvertResult =
  | { ok: true; site: Site; siteReason: string; byAi: boolean }
  | { ok: false; message: string; checks?: QualityCheck[] };

// AI ② 로봇 학습 데이터 변환기: 저장된 관절 벡터를 서버에서 다시 읽어 로봇 학습 데이터로 바꾸고,
// 품질 검사를 통과하면 현장 분류 AI로 현장을 정해 함께 저장한다 (브라우저가 보낸 계산 결과는 믿지 않는다)
export async function convertToRobotData(id: string): Promise<ConvertResult> {
  if (!(await isAdminRequest())) return { ok: false, message: ADMIN_ONLY_MESSAGE };
  if (typeof id !== "string" || !ID_PATTERN.test(id)) return { ok: false, message: "잘못된 영상이에요." };
  const { data, error } = await getSupabase()
    .from("motions")
    .select("name, description, joints, status")
    .eq("id", id)
    .maybeSingle();
  if (error) {
    console.error("로봇 데이터 변환: 읽기 실패", error.message);
    return { ok: false, message: "데이터를 읽지 못했어요. 잠시 후 다시 해 주세요." };
  }
  if (!data || data.status !== "formatted" || !isJointData(data.joints)) {
    return { ok: false, message: "이미 처리됐거나 관절 벡터가 없는 영상이에요. 화면을 새로 고쳐 주세요." };
  }

  const dataset = convertForRobot(data.joints);
  if (!dataset.quality.passed) {
    return {
      ok: false,
      message: "품질 검사를 통과하지 못해 저장하지 않았어요. 다시 추출하거나 반려해 주세요.",
      checks: dataset.quality.checks,
    };
  }

  const moved = dataset.motion.rootMotion.distance;
  const summary = `${data.joints.frames.length / data.joints.fps}초 동작, 몸 중심 이동 ${moved}m, 발 디딤 ${dataset.motion.events.length}번`;
  const site = await classifySite(data.name, data.description, summary);
  const saved = await updateWhen(id, ["formatted"], { dataset, site: site.site });
  if (!saved.ok) return saved;
  return { ok: true, site: site.site, siteReason: site.reason, byAi: site.byAi };
}

// 정형화를 마친 영상에 가격과 지원 로봇을 넣어 판매 승인한다 → 판매 중
export async function approveSale(
  id: string,
  priceInput: unknown,
  robotsInput: unknown,
  siteInput: unknown,
): Promise<Result> {
  if (!(await isAdminRequest())) return { ok: false, message: ADMIN_ONLY_MESSAGE };
  const price = parsePrice(priceInput);
  if (price === null) return { ok: false, message: "가격은 1,000원 이상 10,000,000원 이하로 넣어 주세요." };
  const robots = parseRobots(robotsInput);
  if (robots.length === 0) return { ok: false, message: "지원 로봇을 하나 이상 넣어 주세요." };
  if (!isSite(siteInput)) return { ok: false, message: `현장을 골라 주세요 (${Object.values(SITE_LABEL).join("·")}).` };
  const r = await updateWhen(
    id,
    ["formatted"],
    { status: "on_sale", price, supported_robots: robots, site: siteInput },
    true,
  );
  if (!r.ok && r.message.startsWith("이미 처리된")) {
    return { ok: false, message: "로봇 학습 데이터 변환을 먼저 마쳐 주세요. (또는 이미 처리된 영상이에요)" };
  }
  return r;
}

// 정형화 결과가 마음에 들지 않을 때: 결과를 지우고 정형화 대기(승인됨)로 되돌린다.
// 원본 영상이 이미 지워졌으면 다시 정형화할 수 없으니 반려하도록 알려 준다
export async function redoFormat(id: string): Promise<Result> {
  if (!(await isAdminRequest())) return { ok: false, message: ADMIN_ONLY_MESSAGE };
  if (typeof id !== "string" || !ID_PATTERN.test(id)) return { ok: false, message: "잘못된 영상이에요." };
  const { data } = await getSupabase().from("motions").select("video_path").eq("id", id).maybeSingle();
  if (!data?.video_path) {
    return { ok: false, message: "원본 영상이 지워져 다시 정형화할 수 없어요. 반려해 주세요." };
  }
  return updateWhen(id, ["formatted"], { status: "approved", joints: null, dataset: null, site: null });
}

// 정형화 대기·판매 승인 대기 중인 영상을 사유와 함께 반려한다 (원본이 지워졌거나 결과가 쓸 수 없을 때)
export async function rejectInFormat(id: string, reason: string): Promise<Result> {
  if (!(await isAdminRequest())) return { ok: false, message: ADMIN_ONLY_MESSAGE };
  const text = typeof reason === "string" ? reason.trim().slice(0, 300) : "";
  if (!text) return { ok: false, message: "반려 사유를 넣어 주세요." };
  return updateWhen(id, ["approved", "formatted"], { status: "rejected", reject_reason: text, joints: null, dataset: null });
}
