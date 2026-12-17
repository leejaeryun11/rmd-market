// 운영자 첫 화면 오른쪽: 전체 영상이 자동 처리 단계 어디에 있는지와 판매 요약 (운영자 로그인 확인 뒤에만 보여 준다)

import { isAdminRequest } from "@/lib/server/role";
import { countMotionsByStatus } from "@/lib/server/motions";
import { getSales } from "@/lib/server/sales";
import { summarizeSales } from "@/lib/revenue";
import { formatWon } from "@/lib/format";
import PipelineBoard from "@/app/ui/pipeline-board";
import NotAdmin from "./not-admin";

export default async function AdminStatus() {
  if (!(await isAdminRequest())) return <NotAdmin />;
  const [counts, sales] = await Promise.all([countMotionsByStatus(), getSales()]);
  const summary = summarizeSales(sales);
  return (
    <PipelineBoard
      title="전체 처리 현황"
      stages={[
        { label: "검수 대기", count: counts.checked, hint: "AI 검사를 통과해 승인·반려를 기다려요" },
        { label: "AI ① 추출 대기", count: counts.approved, hint: "승인됨 · 원터치로 관절 벡터를 뽑아 주세요" },
        { label: "AI ② 변환·판매 승인 대기", count: counts.formatted, hint: "원터치로 로봇 데이터로 바꾸고 가격을 정해 주세요" },
        { label: "판매 중", count: counts.on_sale, hint: "구매자 목록에 올라가 있어요" },
      ]}
      stats={[
        { label: "반려", value: `${counts.rejected}개` },
        { label: "판매 건수", value: `${summary.count}건` },
        { label: "전체 판매 금액", value: formatWon(summary.total) },
        { label: "R.M.D 수익 (30%)", value: formatWon(summary.platform) },
      ]}
      note="판매 기록은 실습용 샘플이에요."
    />
  );
}
