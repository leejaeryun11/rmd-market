// 올린 지 30일이 지난 원본 영상을 보관함에서 지운다 (PLAN 작업 11, PRD 7번)
// 단, 운영자가 원본 보관함에서 "영구 보관"을 켠 영상(keep_original)은 지우지 않는다.
// 동작 기록과 정형화된 관절 데이터는 남기고, 원본 영상 파일과 그 위치만 지운다.
//
// 지우는 기준은 두 가지다.
// 1) 기록(motions)에 적힌 영상: 기록을 만든 날짜로 판단한다.
// 2) 기록 없이 보관함에만 남은 영상: 올리기는 됐지만 기록 단계에서 실패했거나 창을 닫은 경우다.
//    보관함 파일을 만든 날짜로 판단해, 이런 파일도 30일을 넘겨 남지 않게 한다.

import "server-only";
import { getSupabase } from "./supabase";
import { isExpired, retentionCutoff } from "@/lib/retention";

const BUCKET = "videos";
const UPLOAD_FOLDER = "uploads";
// 한 번에 읽거나 지우는 개수. 다 지울 때까지 여러 번 반복한다
const BATCH = 100;
// 혹시 모를 무한 반복을 막는 상한 (한 번 실행에 최대 100 × 50 = 5,000개)
const MAX_ROUNDS = 50;

export type CleanupResult = { deleted: number; names: string[]; orphanFiles: number };

export async function deleteExpiredVideos(now = new Date()): Promise<CleanupResult> {
  const supabase = getSupabase();
  const cutoff = retentionCutoff(now).toISOString();
  const names: string[] = [];

  // 1) 기록에 적힌 영상
  for (let round = 0; round < MAX_ROUNDS; round++) {
    const { data, error } = await supabase
      .from("motions")
      .select("id, name, video_path")
      .not("video_path", "is", null)
      .eq("keep_original", false)
      .lt("created_at", cutoff)
      .limit(BATCH);
    if (error) throw new Error(`지울 영상 목록을 읽지 못했습니다: ${error.message}`);
    const rows = (data ?? []) as { id: string; name: string; video_path: string }[];
    if (rows.length === 0) break;

    // 보관함에서 파일을 지운다 (이미 없는 파일은 그냥 넘어간다)
    const removed = await supabase.storage.from(BUCKET).remove(rows.map((r) => r.video_path));
    if (removed.error) throw new Error(`영상 파일을 지우지 못했습니다: ${removed.error.message}`);

    // 기록에서도 원본 영상 위치를 비운다
    const cleared = await supabase
      .from("motions")
      .update({ video_path: null })
      .in("id", rows.map((r) => r.id));
    if (cleared.error) throw new Error(`영상 위치를 비우지 못했습니다: ${cleared.error.message}`);

    names.push(...rows.map((r) => r.name));
    if (rows.length < BATCH) break;
  }

  // 2) 기록 없이 보관함에만 남은 오래된 파일 (1번에서 이미 지운 파일은 목록에 나오지 않는다)
  let orphanFiles = 0;
  let skip = 0; // 영구 보관이라 남긴 파일 수. 다음 목록은 그만큼 건너뛰고 읽는다
  for (let round = 0; round < MAX_ROUNDS; round++) {
    const found = await listExpiredUploads(now, skip);
    if (found.length === 0) break;
    // 영구 보관으로 표시된 기록이 가리키는 파일은 남긴다
    const kept = await supabase.from("motions").select("video_path").eq("keep_original", true).in("video_path", found);
    if (kept.error) throw new Error(`보관 표시를 읽지 못했습니다: ${kept.error.message}`);
    const keep = new Set((kept.data ?? []).map((r) => (r as { video_path: string }).video_path));
    const paths = found.filter((p) => !keep.has(p));
    skip += found.length - paths.length;
    if (paths.length === 0) {
      if (found.length < BATCH) break;
      continue;
    }

    const removed = await supabase.storage.from(BUCKET).remove(paths);
    if (removed.error) throw new Error(`남은 영상 파일을 지우지 못했습니다: ${removed.error.message}`);
    // 혹시 기록이 그 파일을 가리키고 있으면 위치도 비운다
    await supabase.from("motions").update({ video_path: null }).in("video_path", paths);

    orphanFiles += paths.length;
    if (paths.length < BATCH) break;
  }

  return { deleted: names.length, names, orphanFiles };
}

// 보관함 uploads 폴더에서 올린 지 30일이 지난 파일 경로를 오래된 순으로 최대 BATCH개 찾는다
export async function listExpiredUploads(now = new Date(), offset = 0): Promise<string[]> {
  const { data, error } = await getSupabase()
    .storage.from(BUCKET)
    .list(UPLOAD_FOLDER, { limit: BATCH, offset, sortBy: { column: "created_at", order: "asc" } });
  if (error) throw new Error(`보관함 파일 목록을 읽지 못했습니다: ${error.message}`);
  return (data ?? [])
    .filter((f) => f.id && f.created_at && isExpired(f.created_at, now)) // id가 없으면 폴더라 건너뛴다
    .map((f) => `${UPLOAD_FOLDER}/${f.name}`);
}
