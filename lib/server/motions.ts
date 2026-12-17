// 서버에서 동작 데이터를 읽는 함수 모음. 구매자에게 줄 때는 반드시 허용 목록(lib/motion.ts)을 거친다.

import "server-only";
import { connection } from "next/server";
import { getSupabase } from "./supabase";
import {
  rowToMotion,
  type Motion,
  toBuyerMotionDetail,
  toBuyerMotions,
  toProviderMotion,
  type BuyerMotion,
  type BuyerMotionDetail,
  type FormatMotion,
  type MotionRow,
  type MotionStatus,
  type ProviderMotion,
  type ReviewMotion,
  summarizeConverted,
} from "@/lib/motion";

// 목록에 필요한 칸만 읽는다 (관절 데이터는 크기가 커서 목록에서는 읽지 않는다)
const LIST_COLUMNS =
  "id, name, description, supported_robots, price, status, provider_name, video_path, reject_reason, created_at, site";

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
  return Promise.all(motions.map((m) => toReviewMotion(m)));
}

// 운영자 화면용으로 바꾸면서 원본 영상을 볼 수 있는 임시 주소를 만든다
async function toReviewMotion(m: Motion): Promise<ReviewMotion> {
  let videoUrl: string | null = null;
  if (m.videoPath) {
    const signed = await getSupabase().storage.from("videos").createSignedUrl(m.videoPath, VIDEO_URL_SECONDS);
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
}

// 운영자 정형화 화면: 정형화를 기다리는 영상(승인됨)과 판매 승인을 기다리는 영상(정형화 완료)
export async function getFormatQueue(): Promise<{ approved: FormatMotion[]; formatted: FormatMotion[] }> {
  await connection();
  const { data, error } = await getSupabase()
    .from("motions")
    .select("*")
    .in("status", ["approved", "formatted"])
    .order("created_at", { ascending: true });
  if (error) throw new Error(`정형화 대기 목록을 읽지 못했습니다: ${error.message}`);
  const motions = (data ?? []).map((r) => rowToMotion(r as MotionRow));
  const approved = await Promise.all(
    motions
      .filter((m) => m.status === "approved")
      .map(async (m) => ({ ...(await toReviewMotion(m)), joints: null, site: m.site, converted: null })),
  );
  // 판매 승인 단계에서는 원본 영상 대신 정형화된 3D 결과로 확인한다
  const formatted = motions
    .filter((m) => m.status === "formatted" && m.joints)
    .map((m) => ({
      id: m.id,
      name: m.name,
      description: m.description,
      providerName: m.providerName,
      createdAt: m.createdAt,
      videoUrl: null,
      joints: m.joints,
      site: m.site,
      converted: summarizeConverted(m.dataset),
    }));
  return { approved, formatted };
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

// 운영자 첫 화면 현황판용: 상태별 동작 개수 (반드시 운영자 확인 뒤에만 부른다)
export async function countMotionsByStatus(): Promise<Record<MotionStatus, number>> {
  await connection();
  const { data, error } = await getSupabase().from("motions").select("status");
  if (error) throw new Error(`상태별 개수를 읽지 못했습니다: ${error.message}`);
  const counts: Record<MotionStatus, number> = { checked: 0, approved: 0, formatted: 0, on_sale: 0, rejected: 0 };
  for (const row of data ?? []) {
    const s = (row as { status: MotionStatus }).status;
    if (s in counts) counts[s] += 1;
  }
  return counts;
}
