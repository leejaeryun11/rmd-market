"use server";

// 운영자: 판매 상품(개별 동작)과 묶음 패키지를 수정·판매 중지·삭제·추가하는 서버 함수
// 모든 함수는 운영자 로그인 요청만 처리한다 (lib/server/role.ts)

import { refresh } from "next/cache";
import { parsePrice, parseRobots } from "@/lib/motion";
import { parsePackageInput } from "@/lib/packages";
import { isSite } from "@/lib/sites";
import { ADMIN_ONLY_MESSAGE, isAdminRequest } from "@/lib/server/role";
import { getSupabase } from "@/lib/server/supabase";

type Result = { ok: true } | { ok: false; message: string };
const ID_PATTERN = /^[0-9a-f-]{36}$/i;
const FAIL: Result = { ok: false, message: "저장하지 못했어요. 잠시 후 다시 해 주세요." };

async function guard(id?: string): Promise<Result | null> {
  if (!(await isAdminRequest())) return { ok: false, message: ADMIN_ONLY_MESSAGE };
  if (id !== undefined && (typeof id !== "string" || !ID_PATTERN.test(id))) return { ok: false, message: "잘못된 항목이에요." };
  return null;
}

// 판매 중인 상품의 이름·설명·가격·지원 로봇·현장을 고친다
export async function updateProduct(id: string, input: Record<string, unknown>): Promise<Result> {
  const denied = await guard(id);
  if (denied) return denied;
  const name = typeof input.name === "string" ? input.name.trim() : "";
  if (name.length < 1 || name.length > 40) return { ok: false, message: "이름은 1~40자로 넣어 주세요." };
  const description = typeof input.description === "string" ? input.description.trim().slice(0, 500) : "";
  const price = parsePrice(input.price);
  if (price === null) return { ok: false, message: "가격은 1,000원 이상 10,000,000원 이하로 넣어 주세요." };
  const robots = parseRobots(input.robots);
  if (robots.length === 0) return { ok: false, message: "지원 로봇을 하나 이상 넣어 주세요." };
  if (!isSite(input.site)) return { ok: false, message: "현장을 골라 주세요." };
  const { data, error } = await getSupabase()
    .from("motions")
    .update({ name, description, price, supported_robots: robots, site: input.site })
    .eq("id", id)
    .eq("status", "on_sale")
    .select("id");
  if (error) return (console.error("상품 수정 실패:", error.message), FAIL);
  if (!data?.length) return { ok: false, message: "판매 중인 상품이 아니에요. 화면을 새로 고쳐 주세요." };
  refresh();
  return { ok: true };
}

// 판매 중지: 구매자 목록에서 내리고 판매 승인 대기(AI 정형화 센터)로 돌려보낸다. 데이터는 그대로 남는다
export async function stopSale(id: string): Promise<Result> {
  const denied = await guard(id);
  if (denied) return denied;
  const { data, error } = await getSupabase()
    .from("motions")
    .update({ status: "formatted" })
    .eq("id", id)
    .eq("status", "on_sale")
    .select("id");
  if (error) return (console.error("판매 중지 실패:", error.message), FAIL);
  if (!data?.length) return { ok: false, message: "이미 판매 중이 아니에요." };
  refresh();
  return { ok: true };
}

// 상품 삭제: 동작 기록·판매 기록·원본 영상을 모두 지운다. 영구 보관 중인 원본이 있으면 막는다
export async function deleteProduct(id: string): Promise<Result> {
  const denied = await guard(id);
  if (denied) return denied;
  const supabase = getSupabase();
  const { data: row, error } = await supabase.from("motions").select("video_path, keep_original").eq("id", id).maybeSingle();
  if (error) return (console.error("상품 삭제: 읽기 실패", error.message), FAIL);
  if (!row) return { ok: false, message: "이미 지워진 상품이에요." };
  if (row.keep_original) {
    return { ok: false, message: "원본 영상을 영구 보관 중이에요. 원본 보관함에서 보관을 끈 뒤 지워 주세요." };
  }
  if (row.video_path) {
    const removed = await supabase.storage.from("videos").remove([row.video_path]);
    if (removed.error) return (console.error("상품 삭제: 영상 삭제 실패", removed.error.message), FAIL);
  }
  const del = await supabase.from("motions").delete().eq("id", id);
  if (del.error) return (console.error("상품 삭제 실패:", del.error.message), FAIL);
  // 이 동작을 담은 패키지에서도 뺀다
  const { data: pkgs } = await supabase.from("packages").select("id, motion_ids").contains("motion_ids", [id]);
  for (const p of pkgs ?? []) {
    await supabase
      .from("packages")
      .update({ motion_ids: (p.motion_ids as string[]).filter((m) => m !== id) })
      .eq("id", p.id);
  }
  refresh();
  return { ok: true };
}

// 묶음 패키지 추가
export async function createPackage(input: unknown): Promise<Result> {
  const denied = await guard();
  if (denied) return denied;
  const parsed = parsePackageInput(input);
  if (!parsed.ok) return parsed;
  const v = parsed.value;
  const { error } = await getSupabase()
    .from("packages")
    .insert({ name: v.name, description: v.description, site: v.site, price: v.price, motion_ids: v.motionIds });
  if (error) return (console.error("패키지 추가 실패:", error.message), FAIL);
  refresh();
  return { ok: true };
}

// 묶음 패키지 수정
export async function updatePackage(id: string, input: unknown): Promise<Result> {
  const denied = await guard(id);
  if (denied) return denied;
  const parsed = parsePackageInput(input);
  if (!parsed.ok) return parsed;
  const v = parsed.value;
  const { data, error } = await getSupabase()
    .from("packages")
    .update({ name: v.name, description: v.description, site: v.site, price: v.price, motion_ids: v.motionIds })
    .eq("id", id)
    .select("id");
  if (error) return (console.error("패키지 수정 실패:", error.message), FAIL);
  if (!data?.length) return { ok: false, message: "이미 지워진 패키지예요." };
  refresh();
  return { ok: true };
}

// 패키지 판매 / 숨기기
export async function setPackageStatus(id: string, onSale: boolean): Promise<Result> {
  const denied = await guard(id);
  if (denied) return denied;
  const { error } = await getSupabase().from("packages").update({ status: onSale ? "on_sale" : "hidden" }).eq("id", id);
  if (error) return (console.error("패키지 상태 변경 실패:", error.message), FAIL);
  refresh();
  return { ok: true };
}

// 패키지 삭제 (담긴 동작들은 그대로 남는다)
export async function deletePackage(id: string): Promise<Result> {
  const denied = await guard(id);
  if (denied) return denied;
  const { error } = await getSupabase().from("packages").delete().eq("id", id);
  if (error) return (console.error("패키지 삭제 실패:", error.message), FAIL);
  refresh();
  return { ok: true };
}
