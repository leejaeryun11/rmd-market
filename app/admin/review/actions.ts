"use server";

// 운영자 검수 서버 함수: 검사 통과 영상을 승인하거나 사유와 함께 반려한다 (PLAN 작업 8)

import { refresh } from "next/cache";
import { ADMIN_ONLY_MESSAGE, isAdminRequest } from "@/lib/server/role";
import { getSupabase } from "@/lib/server/supabase";

type Result = { ok: true } | { ok: false; message: string };

const ID_PATTERN = /^[0-9a-f-]{36}$/i;

// 검수 대기(checked) 상태인 영상만 바꾼다. 이미 처리된 영상이면 알려 준다
async function updatePending(id: string, values: Record<string, unknown>): Promise<Result> {
  if (typeof id !== "string" || !ID_PATTERN.test(id)) return { ok: false, message: "잘못된 영상이에요." };
  const { data, error } = await getSupabase()
    .from("motions")
    .update(values)
    .eq("id", id)
    .eq("status", "checked")
    .select("id");
  if (error) {
    console.error("검수 처리 실패:", error.message);
    return { ok: false, message: "처리하지 못했어요. 잠시 후 다시 해 주세요." };
  }
  if (!data || data.length === 0) return { ok: false, message: "이미 처리된 영상이에요. 화면을 새로 고쳐 주세요." };
  refresh();
  return { ok: true };
}

export async function approveMotion(id: string): Promise<Result> {
  if (!(await isAdminRequest())) return { ok: false, message: ADMIN_ONLY_MESSAGE };
  return updatePending(id, { status: "approved", reject_reason: null });
}

export async function rejectMotion(id: string, reason: string): Promise<Result> {
  if (!(await isAdminRequest())) return { ok: false, message: ADMIN_ONLY_MESSAGE };
  const text = typeof reason === "string" ? reason.trim().slice(0, 300) : "";
  if (!text) return { ok: false, message: "반려 사유를 넣어 주세요." };
  return updatePending(id, { status: "rejected", reject_reason: text });
}
