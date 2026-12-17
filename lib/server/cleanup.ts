// 올린 지 30일이 지난 원본 영상을 보관함에서 지운다 (PLAN 작업 11)
// 동작 기록과 정형화된 관절 데이터는 남기고, 원본 영상 파일과 그 위치만 지운다.

import "server-only";
import { getSupabase } from "./supabase";
import { retentionCutoff } from "@/lib/retention";

const BUCKET = "videos";
// 한 번에 지우는 파일 수
const BATCH = 100;

export async function deleteExpiredVideos(now = new Date()): Promise<{ deleted: number; names: string[] }> {
  const supabase = getSupabase();
  const { data, error } = await supabase
    .from("motions")
    .select("id, name, video_path")
    .not("video_path", "is", null)
    .lt("created_at", retentionCutoff(now).toISOString())
    .limit(BATCH);
  if (error) throw new Error(`지울 영상 목록을 읽지 못했습니다: ${error.message}`);
  const rows = (data ?? []) as { id: string; name: string; video_path: string }[];
  if (rows.length === 0) return { deleted: 0, names: [] };

  // 1) 보관함에서 파일을 지운다 (이미 없는 파일은 그냥 넘어간다)
  const removed = await supabase.storage.from(BUCKET).remove(rows.map((r) => r.video_path));
  if (removed.error) throw new Error(`영상 파일을 지우지 못했습니다: ${removed.error.message}`);

  // 2) 기록에서도 원본 영상 위치를 비운다
  const cleared = await supabase
    .from("motions")
    .update({ video_path: null })
    .in("id", rows.map((r) => r.id));
  if (cleared.error) throw new Error(`영상 위치를 비우지 못했습니다: ${cleared.error.message}`);

  return { deleted: rows.length, names: rows.map((r) => r.name) };
}
