"use server";

// 운영자: 원본 영상 영구 보관 켜기·끄기 (켜면 30일 자동 삭제에서 빠진다)

import { refresh } from "next/cache";
import { ADMIN_ONLY_MESSAGE, isAdminRequest } from "@/lib/server/role";
import { getSupabase } from "@/lib/server/supabase";

type Result = { ok: true } | { ok: false; message: string };

export async function setKeepOriginal(id: string, keep: boolean): Promise<Result> {
  if (!(await isAdminRequest())) return { ok: false, message: ADMIN_ONLY_MESSAGE };
  if (typeof id !== "string" || !/^[0-9a-f-]{36}$/i.test(id)) return { ok: false, message: "잘못된 영상이에요." };
  const { data, error } = await getSupabase()
    .from("motions")
    .update({ keep_original: keep === true })
    .eq("id", id)
    .not("video_path", "is", null)
    .select("id");
  if (error) {
    console.error("영구 보관 변경 실패:", error.message);
    return { ok: false, message: "저장하지 못했어요. 잠시 후 다시 해 주세요." };
  }
  if (!data?.length) return { ok: false, message: "원본 영상이 이미 지워져 보관할 수 없어요." };
  refresh();
  return { ok: true };
}
