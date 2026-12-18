// 현장별 샘플 동작과 샘플 판매 기록을 Supabase에 넣는 스크립트 (PLAN 작업 2)
// 샘플도 AI ② 로봇 학습 데이터 변환을 거친 결과(dataset)와 현장(site)을 함께 넣는다
// 현장별 묶음 패키지 샘플(가정·공장·병원)도 함께 넣는다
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
  const delPkg = await supabase.from("packages").delete().eq("is_sample", true);
  if (delPkg.error) throw delPkg.error;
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
    .select("id, name, price, site");
  if (error) throw error;

  // 현장별 묶음 패키지: 그 현장 동작을 모두 담고, 따로 살 때보다 20% 싸게 (1,000원 단위)
  const PACKAGES = [
    { site: "home", name: "가정 집안일 패키지", description: "설거지·물걸레질·빨래 등 집안일 도우미 로봇에 필요한 가정 동작 모음" },
    { site: "factory", name: "공장 물류·조립 패키지", description: "상자 들기·부품 꺼내기·나사 조이기 등 공장 현장 동작 모음" },
    { site: "hospital", name: "병원 돌봄 패키지", description: "휠체어 밀기·약 건네기·체온 재기 등 돌봄 로봇에 필요한 병원 동작 모음" },
  ];
  const packages = PACKAGES.map((p) => {
    const list = inserted.filter((m) => m.site === p.site);
    const total = list.reduce((sum, m) => sum + (m.price ?? 0), 0);
    return { ...p, price: Math.round((total * 0.8) / 1000) * 1000, motion_ids: list.map((m) => m.id), is_sample: true };
  });
  const insPkg = await supabase.from("packages").insert(packages);
  if (insPkg.error) throw insPkg.error;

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

  console.log(`샘플 동작 ${inserted.length}개, 샘플 판매 기록 ${sales.length}건, 묶음 패키지 ${packages.length}개를 넣었습니다.`);
}

main().catch((e) => {
  console.error("샘플 데이터 넣기 실패:", e.message ?? e);
  process.exit(1);
});
