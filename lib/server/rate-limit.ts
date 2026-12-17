// 같은 접속 주소(IP)에서 너무 자주 부르는 것을 막는 간단한 횟수 제한 (보안 점검 C6·C7·C8b)
// 서버 메모리에 세므로 서버가 여러 대로 나뉘면 대마다 따로 센다. 그래도 한 사람이 무한히 부르는 것은 크게 늦춘다.

import "server-only";
import { headers } from "next/headers";

const buckets = new Map<string, number[]>();
// 메모리가 끝없이 늘지 않게, 기록한 주소가 이만큼 넘으면 오래된 것부터 비운다
const MAX_KEYS = 5000;

// 요청한 사람의 접속 주소. Vercel은 x-forwarded-for 맨 앞에 실제 주소를 넣는다
export async function clientIp(): Promise<string> {
  const h = await headers();
  return h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "unknown";
}

// 이름(name)별로, 같은 주소가 windowMs 동안 limit번을 넘게 부르면 true (이번 호출은 세지 않는다)
export function overLimit(key: string, limit: number, windowMs: number, now = Date.now()): boolean {
  const recent = (buckets.get(key) ?? []).filter((t) => now - t < windowMs);
  if (recent.length >= limit) {
    buckets.set(key, recent);
    return true;
  }
  recent.push(now);
  buckets.delete(key);
  buckets.set(key, recent);
  if (buckets.size > MAX_KEYS) buckets.delete(buckets.keys().next().value!);
  return false;
}

export async function tooMany(name: string, limit: number, windowMs: number): Promise<boolean> {
  return overLimit(`${name}:${await clientIp()}`, limit, windowMs);
}
