"use server";

// 영상 제공자의 내 영상 목록을 읽는 서버 함수 (상태와 반려 사유만 보낸다)

import { getProviderMotions } from "@/lib/server/motions";
import type { ProviderMotion } from "@/lib/motion";

export async function loadMyVideos(providerName: string): Promise<ProviderMotion[] | null> {
  const name = typeof providerName === "string" ? providerName.trim().slice(0, 30) : "";
  if (!name) return [];
  try {
    return await getProviderMotions(name);
  } catch (e) {
    console.error(e);
    return null;
  }
}
