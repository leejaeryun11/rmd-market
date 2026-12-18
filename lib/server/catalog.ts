// 판매 상품·묶음 패키지·원본 영상 보관함을 읽는 서버 함수
// 운영자용 함수는 반드시 화면에서 운영자 확인(isAdminRequest) 뒤에만 부른다.
// 구매자용 함수는 판매 중인 것만, 허용된 칸만 돌려준다.

import "server-only";
import { connection } from "next/server";
import { getSupabase } from "./supabase";
import { getBuyerMotions } from "./motions";
import { isSite, type Site } from "@/lib/sites";
import { rowToPackage, toBuyerPackage, type BuyerPackage, type Package, type PackageRow } from "@/lib/packages";
import { RETENTION_DAYS } from "@/lib/retention";
import type { MotionStatus } from "@/lib/motion";

const DAY_MS = 24 * 60 * 60 * 1000;
const VIDEO_URL_SECONDS = 60 * 60;

// 운영자: 판매 중인 개별 상품 (판매 건수 포함)
export type AdminProduct = {
  id: string;
  name: string;
  description: string;
  price: number;
  supportedRobots: string[];
  site: Site | null;
  providerName: string;
  sales: number;
  keepOriginal: boolean;
};

export async function getAdminProducts(): Promise<AdminProduct[]> {
  await connection();
  const supabase = getSupabase();
  const { data, error } = await supabase
    .from("motions")
    .select("id, name, description, price, supported_robots, site, provider_name, keep_original")
    .eq("status", "on_sale")
    .order("created_at", { ascending: false });
  if (error) throw new Error(`판매 상품을 읽지 못했습니다: ${error.message}`);
  const sales = await supabase.from("purchases").select("motion_id");
  if (sales.error) throw new Error(`판매 기록을 읽지 못했습니다: ${sales.error.message}`);
  const count = new Map<string, number>();
  for (const s of sales.data ?? []) {
    const id = (s as { motion_id: string }).motion_id;
    count.set(id, (count.get(id) ?? 0) + 1);
  }
  return (data ?? []).map((r) => ({
    id: r.id,
    name: r.name,
    description: r.description,
    price: r.price ?? 0,
    supportedRobots: r.supported_robots ?? [],
    site: isSite(r.site) ? r.site : null,
    providerName: r.provider_name,
    sales: count.get(r.id) ?? 0,
    keepOriginal: !!r.keep_original,
  }));
}

// 운영자: 모든 패키지 (숨긴 것 포함)
export async function getAdminPackages(): Promise<Package[]> {
  await connection();
  const { data, error } = await getSupabase().from("packages").select("*").order("created_at", { ascending: false });
  if (error) throw new Error(`패키지를 읽지 못했습니다: ${error.message}`);
  return (data ?? []).map((r) => rowToPackage(r as PackageRow));
}

// 구매자: 판매 중인 패키지 (판매 중인 동작만 담은 모양)
export async function getBuyerPackages(): Promise<BuyerPackage[]> {
  await connection();
  const [{ data, error }, motions] = await Promise.all([
    getSupabase().from("packages").select("*").eq("status", "on_sale").order("created_at", { ascending: false }),
    getBuyerMotions(),
  ]);
  if (error) throw new Error(`패키지를 읽지 못했습니다: ${error.message}`);
  return (data ?? []).flatMap((r) => toBuyerPackage(rowToPackage(r as PackageRow), motions) ?? []);
}

export async function getBuyerPackage(id: string): Promise<BuyerPackage | null> {
  await connection();
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const [{ data, error }, motions] = await Promise.all([
    getSupabase().from("packages").select("*").eq("id", id).maybeSingle(),
    getBuyerMotions(),
  ]);
  if (error) throw new Error(`패키지를 읽지 못했습니다: ${error.message}`);
  return data ? toBuyerPackage(rowToPackage(data as PackageRow), motions) : null;
}

// 운영자: 원본 영상 보관함
export type ArchiveItem = {
  id: string;
  name: string;
  providerName: string;
  status: MotionStatus;
  createdAt: string;
  keepOriginal: boolean;
  hasVideo: boolean;
  videoUrl: string | null; // 1시간 동안 볼 수 있는 임시 주소
  downloadUrl: string | null; // 내려받기용 임시 주소
  daysLeft: number | null; // 자동 삭제까지 남은 날 (영구 보관이거나 영상이 없으면 null)
};

export async function getArchive(): Promise<ArchiveItem[]> {
  await connection();
  const supabase = getSupabase();
  const { data, error } = await supabase
    .from("motions")
    .select("id, name, provider_name, status, created_at, keep_original, video_path")
    .eq("is_sample", false)
    .order("created_at", { ascending: false });
  if (error) throw new Error(`보관함을 읽지 못했습니다: ${error.message}`);
  const now = Date.now();
  return Promise.all(
    (data ?? []).map(async (r) => {
      let videoUrl: string | null = null;
      let downloadUrl: string | null = null;
      if (r.video_path) {
        const [view, down] = await Promise.all([
          supabase.storage.from("videos").createSignedUrl(r.video_path, VIDEO_URL_SECONDS),
          supabase.storage.from("videos").createSignedUrl(r.video_path, VIDEO_URL_SECONDS, { download: `${r.name}.${r.video_path.split(".").pop() ?? "mp4"}` }),
        ]);
        videoUrl = view.data?.signedUrl ?? null;
        downloadUrl = down.data?.signedUrl ?? null;
      }
      const age = (now - new Date(r.created_at).getTime()) / DAY_MS;
      return {
        id: r.id,
        name: r.name,
        providerName: r.provider_name,
        status: r.status as MotionStatus,
        createdAt: r.created_at,
        keepOriginal: !!r.keep_original,
        hasVideo: !!r.video_path,
        videoUrl,
        downloadUrl,
        daysLeft: r.video_path && !r.keep_original ? Math.max(0, Math.ceil(RETENTION_DAYS - age)) : null,
      };
    }),
  );
}

// 누구나 보는 회사 소개(홍보) 대시보드용 공개 숫자
// 판매 금액·수익·제공자 이름 같은 운영자 전용 정보는 넣지 않고, 개수만 센다
export type PublicStats = {
  motions: number;
  bySite: Record<Site | "none", number>;
  packages: { id: string; name: string; site: Site | null; count: number; discount: number }[];
  providers: number;
  robots: { name: string; count: number }[];
};

export async function getPublicStats(): Promise<PublicStats> {
  await connection();
  const [{ data, error }, packages] = await Promise.all([
    getSupabase().from("motions").select("site, supported_robots, provider_name").eq("status", "on_sale"),
    getBuyerPackages(),
  ]);
  if (error) throw new Error(`공개 통계를 읽지 못했습니다: ${error.message}`);
  const rows = data ?? [];
  const bySite: PublicStats["bySite"] = { home: 0, factory: 0, hospital: 0, common: 0, none: 0 };
  const robots = new Map<string, number>();
  for (const r of rows) {
    bySite[isSite(r.site) ? r.site : "none"]++;
    for (const name of (r.supported_robots ?? []) as string[]) robots.set(name, (robots.get(name) ?? 0) + 1);
  }
  return {
    motions: rows.length,
    bySite,
    packages: packages.map((p) => ({
      id: p.id,
      name: p.name,
      site: p.site,
      count: p.motions.length,
      discount: p.separateTotal > 0 ? Math.round((1 - p.price / p.separateTotal) * 100) : 0,
    })),
    providers: new Set(rows.map((r) => r.provider_name)).size,
    robots: [...robots].map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count),
  };
}
