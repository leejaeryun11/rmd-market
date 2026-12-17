// 서버에서 판매 기록을 읽는 함수 (이번 실습에서는 샘플 판매 기록, PLAN 작업 10)

import "server-only";
import { connection } from "next/server";
import { getSupabase } from "./supabase";
import type { Sale } from "@/lib/revenue";

type SaleRow = { amount: number; motions: { id: string; name: string; provider_name: string } };

// 판매 기록을 동작 이름·영상 제공자와 함께 읽는다. providerName을 주면 그 사람 동작의 판매만 읽는다
export async function getSales(providerName?: string): Promise<Sale[]> {
  await connection(); // 새 판매가 바로 보이도록 매번 새로 읽는다
  let query = getSupabase().from("purchases").select("amount, motions!inner(id, name, provider_name)");
  if (providerName !== undefined) query = query.eq("motions.provider_name", providerName);
  const { data, error } = await query;
  if (error) throw new Error(`판매 기록을 읽지 못했습니다: ${error.message}`);
  return ((data ?? []) as unknown as SaleRow[]).map((r) => ({
    motionId: r.motions.id,
    motionName: r.motions.name,
    providerName: r.motions.provider_name,
    amount: r.amount,
  }));
}
