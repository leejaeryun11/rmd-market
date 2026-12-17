"use server";

// 영상 올리기 서버 함수.
// Vercel은 큰 파일을 서버로 받지 못하므로, 서버는 "업로드 주소"만 발급하고
// 브라우저가 그 주소로 Supabase 비공개 보관함에 직접 올린다 (PLAN 세부 단계 작업 7).

import { randomUUID } from "node:crypto";
import { getSupabase } from "@/lib/server/supabase";
import { tooMany } from "@/lib/server/rate-limit";
import { checkVideoFile, fileExtension, judgeVideo, VIDEO_RULES, type PoseSummary } from "@/lib/video-check";

const BUCKET = "videos";

// 한 접속 주소가 10분 동안 받을 수 있는 업로드 주소 수 (보관함을 쓰레기 파일로 채우지 못하게, 보안 점검 C7)
const UPLOAD_LIMIT = 5;
const UPLOAD_WINDOW_MS = 10 * 60 * 1000;
const VIDEO_TYPES = ["video/mp4", "video/quicktime"];

// 보관함에 올라간 파일이 정말 mp4·mov인지 앞부분을 읽어 확인한다.
// mp4와 mov는 파일 5~8번째 바이트에 상자 이름("ftyp", 오래된 mov는 "moov"·"mdat"·"wide" 등)이 있다.
// 확장자나 브라우저가 적어 보낸 형식은 꾸밀 수 있어서 내용으로 본다
const VIDEO_BOXES = ["ftyp", "moov", "mdat", "wide", "free", "skip", "pnot"];
async function looksLikeVideo(path: string): Promise<boolean> {
  const { data } = await getSupabase().storage.from(BUCKET).createSignedUrl(path, 60);
  if (!data?.signedUrl) return false;
  try {
    const res = await fetch(data.signedUrl, { headers: { Range: "bytes=0-11" }, signal: AbortSignal.timeout(10_000) });
    if (!res.ok) return false;
    const head = new Uint8Array(await res.arrayBuffer()).slice(0, 12);
    return head.length >= 8 && VIDEO_BOXES.includes(String.fromCharCode(...head.slice(4, 8)));
  } catch {
    return false;
  }
}

// 서버 확인을 통과하지 못한 파일은 보관함에서 바로 지운다
async function removeUpload(path: string) {
  const { error } = await getSupabase().storage.from(BUCKET).remove([path]);
  if (error) console.error("올라간 파일 지우기 실패:", error.message);
}

type Fail = { ok: false; message: string };

// 1단계: 파일 형식·크기를 다시 확인하고 업로드 주소를 발급한다
export async function requestUploadUrl(file: {
  name: string;
  size: number;
}): Promise<{ ok: true; path: string; signedUrl: string } | Fail> {
  if (!file || typeof file.name !== "string" || typeof file.size !== "number" || !Number.isFinite(file.size)) {
    return { ok: false, message: "잘못된 파일 정보예요. 영상을 다시 골라 주세요." };
  }
  if (await tooMany("upload", UPLOAD_LIMIT, UPLOAD_WINDOW_MS)) {
    return { ok: false, message: "짧은 시간에 너무 많이 올렸어요. 10분 뒤에 다시 올려 주세요." };
  }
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
  // 브라우저가 알려 준 값이 아니라, 실제로 올라간 파일의 크기·형식·내용을 서버에서 다시 확인한다 (보안 점검 C7)
  const size = info.data.size ?? 0;
  const type = info.data.contentType ?? "";
  if (size <= 0 || size > VIDEO_RULES.maxBytes || !VIDEO_TYPES.includes(type) || !(await looksLikeVideo(input.path))) {
    await removeUpload(input.path);
    return { ok: false, message: "올라간 파일이 mp4·mov 영상이 아니거나 100MB를 넘어요. 영상을 다시 골라 주세요." };
  }
  // 같은 파일로 두 번 기록하지 못하게 한다
  const { count } = await supabase.from("motions").select("id", { count: "exact", head: true }).eq("video_path", input.path);
  if (count) return { ok: false, message: "이미 올린 영상이에요. 처음부터 다시 올려 주세요." };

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
