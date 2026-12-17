// 동작별 판매 실적 표 (영상 제공자 수익 내역과 운영자 판매 현황이 같이 쓴다)

import { formatWon } from "@/lib/format";
import type { SalesSummary } from "@/lib/revenue";

export default function SalesTable({ summary, showProvider }: { summary: SalesSummary; showProvider: boolean }) {
  return (
    <div className="overflow-x-auto rounded-xl border border-zinc-200 dark:border-zinc-800">
      <table className="w-full text-sm">
        <thead className="bg-zinc-50 text-left text-zinc-600 dark:bg-zinc-900 dark:text-zinc-400">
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
            <tr key={r.motionId} className="border-t border-zinc-200 dark:border-zinc-800">
              <td className="px-4 py-3">{r.motionName}</td>
              {showProvider && <td className="px-4 py-3">{r.providerName}</td>}
              <td className="px-4 py-3 text-right">{r.count}건</td>
              <td className="px-4 py-3 text-right">{formatWon(r.total)}</td>
              <td className="px-4 py-3 text-right">{formatWon(r.provider)}</td>
              <td className="px-4 py-3 text-right">{formatWon(r.platform)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot className="border-t-2 border-zinc-300 font-semibold dark:border-zinc-700">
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
