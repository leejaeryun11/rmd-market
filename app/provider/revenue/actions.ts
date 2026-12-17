"use server";

// 영상 제공자의 수익 내역을 읽는 서버 함수 (내 동작의 판매 실적과 70% 몫만 보낸다)

import { summarizeSales, type SalesSummary } from "@/lib/revenue";
import { getSales } from "@/lib/server/sales";

export async function loadMyRevenue(providerName: string): Promise<SalesSummary | null> {
  const name = typeof providerName === "string" ? providerName.trim().slice(0, 30) : "";
  if (!name) return summarizeSales([]);
  try {
    return summarizeSales(await getSales(name));
  } catch (e) {
    console.error(e);
    return null;
  }
}
