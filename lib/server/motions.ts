// 서버에서 동작 데이터를 읽는 함수 모음. 구매자에게 줄 때는 반드시 허용 목록(lib/motion.ts)을 거친다.

import "server-only";
import { connection } from "next/server";
import { getSupabase } from "./supabase";
import {
  rowToMotion,
  toBuyerMotionDetail,
  toBuyerMotions,
  toProviderMotion,
  type BuyerMotion,
  type BuyerMotionDetail,
  type MotionRow,
  type ProviderMotion,
  type ReviewMotion,
} from "@/lib/motion";

// 목록에 필요한 칸만 읽는다 (관절 데이터는 크기가 커서 목록에서는 읽지 않는다)
const LIST_COLUMNS =
  "id, name, description, supported_robots, price, status, provider_name, video_path, reject_reason, created_at";

// 구매자에게 보여 줄 판매 중인 동작 목록 (최신순)
export async function getBuyerMotions(): Promise<BuyerMotion[]> {
  await connection(); // 운영자가 판매 등록하면 바로 보이도록 매번 새로 읽는다
  const { data, error } = await getSupabase()
    .from("motions")
    .select(LIST_COLUMNS)
    .eq("status", "on_sale")
    .order("created_at", { ascending: false });
  if (error) throw new Error(`동작 목록을 읽지 못했습니다: ${error.message}`);
  const rows = (data ?? []).map((r) => ({ ...r, joints: null }) as MotionRow);
  return toBuyerMotions(rows.map(rowToMotion));
}

// 구매자 상세 화면용 동작 하나. 판매 중이 아니거나 없으면 null
export async function getBuyerMotionDetail(id: string): Promise<BuyerMotionDetail | null> {
  await connection();
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const { data, error } = await getSupabase()
    .from("motions")
    .select("*")
    .eq("id", id)
    .eq("status", "on_sale")
    .maybeSingle();
  if (error) throw new Error(`동작 정보를 읽지 못했습니다: ${error.message}`);
  if (!data) return null;
  return toBuyerMotionDetail(rowToMotion(data as MotionRow));
}

// 원본 영상을 볼 수 있는 임시 주소의 유효 시간 (1시간). 보관함은 비공개라 이 주소로만 볼 수 있다
const VIDEO_URL_SECONDS = 60 * 60;

// 운영자 검수 대기 목록: AI 검사를 통과한 영상 (오래된 순)
export async function getPendingMotions(): Promise<ReviewMotion[]> {
  await connection();
  const supabase = getSupabase();
  const { data, error } = await supabase
    .from("motions")
    .select(LIST_COLUMNS)
    .eq("status", "checked")
    .order("created_at", { ascending: true });
  if (error) throw new Error(`검수 대기 목록을 읽지 못했습니다: ${error.message}`);
  const motions = (data ?? []).map((r) => rowToMotion({ ...r, joints: null } as MotionRow));
  return Promise.all(
    motions.map(async (m) => {
      let videoUrl: string | null = null;
      if (m.videoPath) {
        const signed = await supabase.storage.from("videos").createSignedUrl(m.videoPath, VIDEO_URL_SECONDS);
        videoUrl = signed.data?.signedUrl ?? null;
      }
      return {
        id: m.id,
        name: m.name,
        description: m.description,
        providerName: m.providerName,
        createdAt: m.createdAt,
        videoUrl,
      };
    }),
  );
}

// 영상 제공자의 내 영상 목록 (최신순). 로그인이 없어 이름으로 찾는다 (PRD 6번: 역할 선택으로 대신)
export async function getProviderMotions(providerName: string): Promise<ProviderMotion[]> {
  const { data, error } = await getSupabase()
    .from("motions")
    .select(LIST_COLUMNS)
    .eq("provider_name", providerName)
    .order("created_at", { ascending: false });
  if (error) throw new Error(`내 영상 목록을 읽지 못했습니다: ${error.message}`);
  return (data ?? []).map((r) => toProviderMotion(rowToMotion({ ...r, joints: null } as MotionRow)));
}
