// 서버 전용 Supabase 연결. 비밀 키를 쓰므로 브라우저 코드에서 불러오면 빌드가 실패하도록 막는다.

import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

let client: SupabaseClient | null = null;

export function getSupabase(): SupabaseClient {
  if (client) return client;
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) {
    throw new Error("SUPABASE_URL 또는 SUPABASE_SECRET_KEY 환경 변수가 없습니다.");
  }
  client = createClient(url, key, { auth: { persistSession: false } });
  return client;
}
