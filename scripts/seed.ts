// 현장별 샘플 동작과 샘플 판매 기록을 Supabase에 넣는 스크립트 (PLAN 작업 2)
// 샘플도 AI ② 로봇 학습 데이터 변환을 거친 결과(dataset)와 현장(site)을 함께 넣는다
// 실행: npm run seed  (여러 번 실행해도 샘플만 지우고 새로 넣는다)

import { createClient } from "@supabase/supabase-js";
import { convertForRobot } from "../lib/robot-training";
import { buildSampleMotions, SAMPLE_SALES } from "../lib/sample-motions";

const url = process.env.SUPABASE_URL;
const key = process.env.SUPABASE_SECRET_KEY;
if (!url || !key) {
  throw new Error(".env.local에 SUPABASE_URL과 SUPABASE_SECRET_KEY가 필요합니다.");
}

const supabase = createClient(url, key, { auth: { persistSession: false } });
const BUYERS = ["한빛로보틱스", "미래모션", "에이원로봇"];

async function main() {
  // 이전 샘플 지우기 (판매 기록은 동작을 지우면 함께 지워진다)
  const del = await supabase.from("motions").delete().eq("is_sample", true);
  if (del.error) throw del.error;

  const samples = buildSampleMotions();
  const { data: inserted, error } = await supabase
    .from("motions")
    .insert(
      samples.map((s) => ({
        name: s.name,
        description: s.description,
        supported_robots: s.supportedRobots,
        price: s.price,
        status: "on_sale",
        provider_name: s.providerName,
        joints: s.joints,
        site: s.site,
        dataset: convertForRobot(s.joints),
        is_sample: true,
      })),
    )
    .select("id, name, price");
  if (error) throw error;

  const sales = inserted.flatMap((m, i) =>
    Array.from({ length: SAMPLE_SALES[m.name] ?? 0 }, (_, n) => ({
      motion_id: m.id,
      buyer_name: BUYERS[(i + n) % BUYERS.length],
      amount: m.price,
      is_sample: true,
    })),
  );
  const ins = await supabase.from("purchases").insert(sales);
  if (ins.error) throw ins.error;

  console.log(`샘플 동작 ${inserted.length}개, 샘플 판매 기록 ${sales.length}건을 넣었습니다.`);
}

main().catch((e) => {
  console.error("샘플 데이터 넣기 실패:", e.message ?? e);
  process.exit(1);
});
