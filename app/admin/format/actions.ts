"use server";

// 운영자 정형화·판매 등록 서버 함수 (PLAN 작업 9)
// AI가 정형화한 결과는 운영자가 3D로 확인하고 가격을 넣어 승인해야만 판매 목록에 올라간다 (PRD 원칙)

import { refresh } from "next/cache";
import { isJointData } from "@/lib/joints";
import { parsePrice, parseRobots } from "@/lib/motion";
import { getSupabase } from "@/lib/server/supabase";

type Result = { ok: true } | { ok: false; message: string };

const ID_PATTERN = /^[0-9a-f-]{36}$/i;
// 60초 영상을 1초에 15장면으로 뽑으면 900장면. 여유를 두고 상한을 정한다
const MAX_FRAMES = 1200;

// 정해진 상태인 영상만 바꾼다. 이미 다른 상태로 넘어갔으면 알려 준다
async function updateWhen(id: string, from: string, values: Record<string, unknown>): Promise<Result> {
  if (typeof id !== "string" || !ID_PATTERN.test(id)) return { ok: false, message: "잘못된 영상이에요." };
  const { data, error } = await getSupabase().from("motions").update(values).eq("id", id).eq("status", from).select("id");
  if (error) {
    console.error("정형화·판매 처리 실패:", error.message);
    return { ok: false, message: "저장하지 못했어요. 잠시 후 다시 해 주세요." };
  }
  if (!data || data.length === 0) return { ok: false, message: "이미 처리된 영상이에요. 화면을 새로 고쳐 주세요." };
  refresh();
  return { ok: true };
}

// 승인된 영상의 정형화 결과(장면별 33개 관절 좌표)를 저장한다 → 정형화 완료
export async function saveFormatted(id: string, joints: unknown): Promise<Result> {
  if (!isJointData(joints) || joints.frames.length > MAX_FRAMES) {
    return { ok: false, message: "정형화 결과 형식이 맞지 않아요. 다시 실행해 주세요." };
  }
  return updateWhen(id, "approved", { status: "formatted", joints });
}

// 정형화를 마친 영상에 가격과 지원 로봇을 넣어 판매 승인한다 → 판매 중
export async function approveSale(id: string, priceInput: unknown, robotsInput: unknown): Promise<Result> {
  const price = parsePrice(priceInput);
  if (price === null) return { ok: false, message: "가격은 1,000원 이상 10,000,000원 이하로 넣어 주세요." };
  const robots = parseRobots(robotsInput);
  if (robots.length === 0) return { ok: false, message: "지원 로봇을 하나 이상 넣어 주세요." };
  return updateWhen(id, "formatted", { status: "on_sale", price, supported_robots: robots });
}
