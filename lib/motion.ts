// 동작 데이터의 모양과, 구매자에게 내보내도 되는 정보만 골라내는 안전장치
//
// PRD 7번 원칙: 원본 영상은 운영자만 볼 수 있다. 구매자에게는 원본 영상을 보여 주지 않는다.
// 로그인이 없는 실습(PRD 6번)이라 누가 서버 API를 부르는지는 가려낼 수 없다.
// 그래서 구매자 쪽으로 나가는 응답은 반드시 toBuyerMotions()를 거쳐,
// 판매 중인 데이터의 허용된 칸만 내보낸다. 새 칸을 추가해도 여기서 고르지 않으면 나가지 않는다.

import type { JointData } from "./joints";
import { isRobotDataset, type RobotDataset } from "./robot-training";
import { isSite, type Site } from "./sites";

// 동작 데이터의 처리 상태 (PLAN 세부 단계: 검사 통과 → 승인 → 정형화 완료 → 판매 중 / 반려)
export type MotionStatus = "checked" | "approved" | "formatted" | "on_sale" | "rejected";

// 저장소에 보관하는 동작 데이터 전체 (운영자와 서버 코드만 다룬다)
export type Motion = {
  id: string;
  name: string;
  description: string;
  supportedRobots: string[];
  price: number | null; // 운영자가 정하기 전에는 비어 있다
  status: MotionStatus;
  providerName: string; // 영상 제공자 이름 (구매자에게 보내지 않는다)
  videoPath: string | null; // 원본 영상 위치 (운영자 전용, 구매자에게 절대 보내지 않는다)
  joints: JointData | null; // 정형화된 관절 데이터 (정형화 전에는 비어 있다)
  site: Site | null; // 쓰이는 현장: 가정·공장·병원·공통 (로봇 학습 데이터로 변환할 때 정한다)
  dataset: RobotDataset | null; // 로봇 학습 데이터 변환 결과 (변환 전에는 비어 있다)
  rejectReason: string | null; // 반려 사유 (영상 제공자와 운영자만 본다)
  createdAt: string; // 올린 날짜 (ISO 형식)
};

// 구매자에게 보내도 되는 정보
export type BuyerMotion = {
  id: string;
  name: string;
  description: string;
  supportedRobots: string[];
  price: number;
  site: Site | null;
};

// 구매자 상세 화면용: 3D 미리보기에 쓸 관절 데이터를 함께 보낸다 (가상 형상만, 원본 영상은 없음)
export type BuyerMotionDetail = BuyerMotion & { joints: JointData };

// 구매자에게 보여도 되는 상태인지: 판매 중이고 가격이 정해져 있어야 한다
function isForSale(m: Motion): m is Motion & { price: number } {
  return m.status === "on_sale" && m.price !== null;
}

// 허용된 칸만 새로 담는다
function pickBuyerFields(m: Motion & { price: number }): BuyerMotion {
  return {
    id: m.id,
    name: m.name,
    description: m.description,
    supportedRobots: [...m.supportedRobots],
    price: m.price,
    site: m.site,
  };
}

// 판매 중이고 가격이 정해진 동작만 남기고, 허용된 칸만 새로 담아 돌려준다
export function toBuyerMotions(motions: Motion[]): BuyerMotion[] {
  return motions.filter(isForSale).map(pickBuyerFields);
}

// 상세 화면용: 판매 중이고 관절 데이터가 있을 때만 돌려준다. 아니면 null
export function toBuyerMotionDetail(m: Motion): BuyerMotionDetail | null {
  if (!isForSale(m) || !m.joints) return null;
  return { ...pickBuyerFields(m), joints: m.joints };
}

// 저장소의 한 줄(snake_case)을 앱에서 쓰는 모양(camelCase)으로 바꾼다
export type MotionRow = {
  id: string;
  name: string;
  description: string;
  supported_robots: string[] | null;
  price: number | null;
  status: MotionStatus;
  provider_name: string;
  video_path: string | null;
  joints: JointData | null;
  site?: string | null;
  dataset?: unknown;
  reject_reason: string | null;
  created_at: string;
};

export function rowToMotion(r: MotionRow): Motion {
  return {
    id: r.id,
    name: r.name,
    description: r.description,
    supportedRobots: r.supported_robots ?? [],
    price: r.price,
    status: r.status,
    providerName: r.provider_name,
    videoPath: r.video_path,
    joints: r.joints,
    site: isSite(r.site) ? r.site : null,
    dataset: isRobotDataset(r.dataset) ? r.dataset : null,
    rejectReason: r.reject_reason,
    createdAt: r.created_at,
  };
}

// 상태를 화면에 보여 줄 때 쓰는 이름
export const STATUS_LABEL: Record<MotionStatus, string> = {
  checked: "검사 통과 · 검수 대기",
  approved: "승인됨 · 정형화 대기",
  formatted: "벡터 추출 완료 · 로봇 데이터 변환·판매 승인 대기",
  on_sale: "판매 중",
  rejected: "반려됨",
};

// 영상 제공자의 "내 영상" 목록에 보내는 정보 (원본 영상 위치와 관절 데이터는 보내지 않는다)
export type ProviderMotion = {
  id: string;
  name: string;
  status: MotionStatus;
  rejectReason: string | null;
  createdAt: string;
};

export function toProviderMotion(m: Motion): ProviderMotion {
  return { id: m.id, name: m.name, status: m.status, rejectReason: m.rejectReason, createdAt: m.createdAt };
}

// 운영자 검수 화면용: 원본 영상을 볼 수 있는 임시 주소를 함께 담는다 (운영자 전용)
export type ReviewMotion = {
  id: string;
  name: string;
  description: string;
  providerName: string;
  createdAt: string;
  videoUrl: string | null;
};

// 운영자 정형화 화면용 (운영자 전용): 승인된 영상은 원본 영상 주소, 정형화를 마친 영상은 관절 데이터를 담는다
// 로봇 학습 데이터로 변환을 마쳤으면 현장 분류와 변환 결과 요약(품질 검사 등)을 함께 담는다
export type FormatMotion = ReviewMotion & {
  joints: JointData | null;
  site: Site | null;
  converted: ConvertedSummary | null;
};

// 운영자 화면에 보여 줄 변환 결과 요약 (에피소드 전체 값은 크기가 커서 보내지 않는다)
export type ConvertedSummary = {
  stateCount: number;
  length: number;
  events: number;
  quality: RobotDataset["quality"];
};

export function summarizeConverted(ds: RobotDataset | null): ConvertedSummary | null {
  if (!ds) return null;
  return {
    stateCount: ds.episode.stateNames.length,
    length: ds.episode.length,
    events: ds.motion.events.length,
    quality: ds.quality,
  };
}

// 판매 승인 때 넣는 값의 범위
export const PRICE_MIN = 1000;
export const PRICE_MAX = 10_000_000;

// 가격 입력 확인: 1,000원 이상 1,000만 원 이하의 정수. 맞지 않으면 null
export function parsePrice(value: unknown): number | null {
  const n = typeof value === "number" ? value : Number(String(value ?? "").replace(/[,\s원]/g, ""));
  if (!Number.isInteger(n) || n < PRICE_MIN || n > PRICE_MAX) return null;
  return n;
}

// 지원 로봇 입력 확인: 쉼표로 나눈 이름, 빈 칸과 중복은 빼고 최대 5개, 이름은 20자까지
export function parseRobots(value: unknown): string[] {
  const list = Array.isArray(value) ? value : String(value ?? "").split(",");
  const names = list.map((v) => String(v).trim().slice(0, 20)).filter(Boolean);
  return [...new Set(names)].slice(0, 5);
}
