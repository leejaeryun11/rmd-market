"use server";

// 영상 올리기 서버 함수.
// Vercel은 큰 파일을 서버로 받지 못하므로, 서버는 "업로드 주소"만 발급하고
// 브라우저가 그 주소로 Supabase 비공개 보관함에 직접 올린다 (PLAN 세부 단계 작업 7).

import { randomUUID } from "node:crypto";
import { getSupabase } from "@/lib/server/supabase";
import { checkVideoFile, fileExtension, judgeVideo, type PoseSummary } from "@/lib/video-check";

const BUCKET = "videos";

type Fail = { ok: false; message: string };

// 1단계: 파일 형식·크기를 다시 확인하고 업로드 주소를 발급한다
export async function requestUploadUrl(file: {
  name: string;
  size: number;
}): Promise<{ ok: true; path: string; signedUrl: string } | Fail> {
  const reasons = checkVideoFile(file);
  if (reasons.length > 0) return { ok: false, message: reasons.join(" ") };

  const path = `uploads/${randomUUID()}.${fileExtension(file.name)}`;
  const { data, error } = await getSupabase().storage.from(BUCKET).createSignedUploadUrl(path);
  if (error || !data) {
    console.error("업로드 주소 발급 실패:", error?.message);
    return { ok: false, message: "잠시 후 다시 올려 주세요." };
  }
  return { ok: true, path, signedUrl: data.signedUrl };
}

function cleanText(value: unknown, max: number): string {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

// 2단계: 보관함에 파일이 실제로 올라갔는지 확인하고, "검사 통과" 상태로 기록한다
export async function registerUpload(input: {
  path: string;
  name: string;
  description: string;
  providerName: string;
  check: { durationSec: number } & PoseSummary;
}): Promise<{ ok: true; id: string } | Fail> {
  const name = cleanText(input.name, 50);
  const description = cleanText(input.description, 500);
  const providerName = cleanText(input.providerName, 30);
  if (!name) return { ok: false, message: "동작 이름을 넣어 주세요." };
  if (!description) return { ok: false, message: "동작 설명을 넣어 주세요." };
  if (!providerName) return { ok: false, message: "처음 화면에서 이름을 넣고 다시 들어와 주세요." };
  if (typeof input.path !== "string" || !/^uploads\/[0-9a-f-]{36}\.(mp4|mov)$/.test(input.path)) {
    return { ok: false, message: "잘못된 업로드 정보예요. 처음부터 다시 올려 주세요." };
  }
  // 검사를 통과한 결과만 기록한다
  if (!judgeVideo(input.check).passed) {
    return { ok: false, message: "촬영 기준 검사를 통과한 영상만 올릴 수 있어요." };
  }

  const supabase = getSupabase();
  const info = await supabase.storage.from(BUCKET).info(input.path);
  if (info.error) {
    return { ok: false, message: "영상이 보관함에 올라가지 않았어요. 잠시 후 다시 올려 주세요." };
  }

  const { data, error } = await supabase
    .from("motions")
    .insert({ name, description, provider_name: providerName, video_path: input.path, status: "checked" })
    .select("id")
    .single();
  if (error || !data) {
    console.error("동작 기록 실패:", error?.message);
    return { ok: false, message: "기록하지 못했어요. 잠시 후 다시 올려 주세요." };
  }
  return { ok: true, id: data.id as string };
}
