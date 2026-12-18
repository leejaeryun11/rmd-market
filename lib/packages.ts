// 묶음 패키지: 운영자가 판매 중인 동작 여러 개를 골라 한 상품으로 파는 것 (예: 병원 돌봄 패키지)
// 입력 확인과, 구매자에게 보여 줄 모양으로 바꾸는 순수 계산만 둔다 (서버·테스트 공용)

import { parsePrice, type BuyerMotion } from "./motion";
import { isSite, type Site } from "./sites";

export const PACKAGE_MIN_MOTIONS = 2;
export const PACKAGE_MAX_MOTIONS = 30;
const ID_PATTERN = /^[0-9a-f-]{36}$/i;

export type PackageStatus = "on_sale" | "hidden";

// 저장소의 패키지 (운영자용)
export type Package = {
  id: string;
  name: string;
  description: string;
  site: Site | null;
  price: number;
  motionIds: string[];
  status: PackageStatus;
  createdAt: string;
};

export type PackageRow = {
  id: string;
  name: string;
  description: string;
  site: string | null;
  price: number;
  motion_ids: string[] | null;
  status: string;
  created_at: string;
};

export function rowToPackage(r: PackageRow): Package {
  return {
    id: r.id,
    name: r.name,
    description: r.description,
    site: isSite(r.site) ? r.site : null,
    price: r.price,
    motionIds: [...(r.motion_ids ?? [])],
    status: r.status === "hidden" ? "hidden" : "on_sale",
    createdAt: r.created_at,
  };
}

// 구매자에게 보여 줄 패키지: 지금 판매 중인 동작만 담는다
export type BuyerPackage = {
  id: string;
  name: string;
  description: string;
  site: Site | null;
  price: number;
  motions: { id: string; name: string; price: number }[];
  separateTotal: number; // 따로 사면 얼마인지
};

// 판매 중이 아니거나, 판매 중인 동작이 2개보다 적게 남은 패키지는 보여 주지 않는다 (null)
export function toBuyerPackage(pkg: Package, onSale: BuyerMotion[]): BuyerPackage | null {
  if (pkg.status !== "on_sale") return null;
  const byId = new Map(onSale.map((m) => [m.id, m]));
  const motions = pkg.motionIds.flatMap((id) => {
    const m = byId.get(id);
    return m ? [{ id: m.id, name: m.name, price: m.price }] : [];
  });
  if (motions.length < PACKAGE_MIN_MOTIONS) return null;
  return {
    id: pkg.id,
    name: pkg.name,
    description: pkg.description,
    site: pkg.site,
    price: pkg.price,
    motions,
    separateTotal: motions.reduce((s, m) => s + m.price, 0),
  };
}

export type PackageInput = { name: string; description: string; site: Site | null; price: number; motionIds: string[] };

// 운영자가 넣은 패키지 값 확인. 맞지 않으면 이유를 돌려준다
export function parsePackageInput(raw: unknown): { ok: true; value: PackageInput } | { ok: false; message: string } {
  if (!raw || typeof raw !== "object") return { ok: false, message: "패키지 정보가 비어 있어요." };
  const r = raw as Record<string, unknown>;
  const name = typeof r.name === "string" ? r.name.trim() : "";
  if (name.length < 1 || name.length > 40) return { ok: false, message: "패키지 이름은 1~40자로 넣어 주세요." };
  const description = typeof r.description === "string" ? r.description.trim().slice(0, 300) : "";
  const price = parsePrice(r.price);
  if (price === null) return { ok: false, message: "가격은 1,000원 이상 10,000,000원 이하로 넣어 주세요." };
  const site = r.site === "" || r.site === null || r.site === undefined ? null : isSite(r.site) ? r.site : undefined;
  if (site === undefined) return { ok: false, message: "현장 값이 올바르지 않아요." };
  const ids = Array.isArray(r.motionIds) ? r.motionIds.filter((x): x is string => typeof x === "string" && ID_PATTERN.test(x)) : [];
  const motionIds = [...new Set(ids)];
  if (motionIds.length < PACKAGE_MIN_MOTIONS || motionIds.length > PACKAGE_MAX_MOTIONS) {
    return { ok: false, message: `동작을 ${PACKAGE_MIN_MOTIONS}~${PACKAGE_MAX_MOTIONS}개 골라 주세요.` };
  }
  return { ok: true, value: { name, description, site, price, motionIds } };
}
