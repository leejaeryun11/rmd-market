// 판매 중인 동작 목록 (서버에서 Supabase를 읽어 그린다)

import { getBuyerMotions } from "@/lib/server/motions";
import MotionCard from "./motion-card";

export default async function MotionList() {
  const motions = await getBuyerMotions();
  if (motions.length === 0) {
    return <p className="text-slate-400">아직 판매 중인 동작이 없어요.</p>;
  }
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {motions.map((m) => (
        <MotionCard key={m.id} motion={m} />
      ))}
    </div>
  );
}
