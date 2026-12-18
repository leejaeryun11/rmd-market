// 동작별 판매 실적 표 (영상 제공자 수익 내역과 운영자 판매 현황이 같이 쓴다)

import { formatWon } from "@/lib/format";
import type { SalesSummary } from "@/lib/revenue";

export default function SalesTable({ summary, showProvider }: { summary: SalesSummary; showProvider: boolean }) {
  return (
    <div className="glass overflow-x-auto rounded-xl">
      <table className="w-full text-sm">
        <thead className="bg-white/50 text-left text-slate-700">
          <tr>
            <th className="px-4 py-3 font-medium">동작</th>
            {showProvider && <th className="px-4 py-3 font-medium">영상 제공자</th>}
            <th className="px-4 py-3 text-right font-medium">판매 건수</th>
            <th className="px-4 py-3 text-right font-medium">판매 금액</th>
            <th className="px-4 py-3 text-right font-medium">제공자 몫 70%</th>
            <th className="px-4 py-3 text-right font-medium">R.M.D 몫 30%</th>
          </tr>
        </thead>
        <tbody>
          {summary.rows.map((r) => (
            <tr key={r.motionId} className="border-t border-black/[0.07]">
              <td className="px-4 py-3">{r.motionName}</td>
              {showProvider && <td className="px-4 py-3">{r.providerName}</td>}
              <td className="px-4 py-3 text-right">{r.count}건</td>
              <td className="px-4 py-3 text-right">{formatWon(r.total)}</td>
              <td className="px-4 py-3 text-right">{formatWon(r.provider)}</td>
              <td className="px-4 py-3 text-right">{formatWon(r.platform)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot className="border-t-2 border-black/10 font-semibold">
          <tr>
            <td className="px-4 py-3" colSpan={showProvider ? 2 : 1}>
              합계
            </td>
            <td className="px-4 py-3 text-right">{summary.count}건</td>
            <td className="px-4 py-3 text-right">{formatWon(summary.total)}</td>
            <td className="px-4 py-3 text-right">{formatWon(summary.provider)}</td>
            <td className="px-4 py-3 text-right">{formatWon(summary.platform)}</td>
          </tr>
        </tfoot>
      </table>
    </div>
  );
}
