// 수익 배분 계산 (PRD: 영상 제공자 70%, R.M.D Market 30%)
// 이번 실습에는 실제 결제·정산이 없어서, 샘플 판매 기록으로 계산만 해서 보여 준다 (PRD 6번)

export const PROVIDER_SHARE = 0.7;

// 판매 금액 하나를 나눈다. 원 단위로 반올림하고, 두 몫을 더하면 항상 판매 금액이 되게 운영자 몫은 나머지로 정한다
export function splitRevenue(amount: number): { provider: number; platform: number } {
  const provider = Math.round(amount * PROVIDER_SHARE);
  return { provider, platform: amount - provider };
}

// 판매 기록 한 줄 (구매자 이름은 영상 제공자에게 보여 주지 않는다)
export type Sale = {
  motionId: string;
  motionName: string;
  providerName: string;
  amount: number;
};

// 동작별 판매 실적
export type MotionSales = {
  motionId: string;
  motionName: string;
  providerName: string;
  count: number; // 판매 건수
  total: number; // 판매 금액 합계
  provider: number; // 영상 제공자 몫 (70%)
  platform: number; // R.M.D Market 몫 (30%)
};

export type SalesSummary = { rows: MotionSales[]; count: number; total: number; provider: number; platform: number };

// 판매 기록을 동작별로 모으고 전체 합계를 낸다 (판매 금액이 큰 순)
export function summarizeSales(sales: Sale[]): SalesSummary {
  const byMotion = new Map<string, MotionSales>();
  for (const s of sales) {
    const row =
      byMotion.get(s.motionId) ??
      { motionId: s.motionId, motionName: s.motionName, providerName: s.providerName, count: 0, total: 0, provider: 0, platform: 0 };
    const share = splitRevenue(s.amount);
    row.count += 1;
    row.total += s.amount;
    row.provider += share.provider;
    row.platform += share.platform;
    byMotion.set(s.motionId, row);
  }
  const rows = [...byMotion.values()].sort((a, b) => b.total - a.total || a.motionName.localeCompare(b.motionName, "ko"));
  return {
    rows,
    count: rows.reduce((n, r) => n + r.count, 0),
    total: rows.reduce((n, r) => n + r.total, 0),
    provider: rows.reduce((n, r) => n + r.provider, 0),
    platform: rows.reduce((n, r) => n + r.platform, 0),
  };
}
