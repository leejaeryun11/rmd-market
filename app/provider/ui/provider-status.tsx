"use client";

// 영상 제공자 첫 화면 오른쪽: 내가 올린 영상이 자동 처리 단계 어디에 있는지와 내 수익 요약

import { useEffect, useState } from "react";
import { useCurrentUser } from "@/lib/current-user";
import { loadMyVideos } from "@/app/provider/videos/actions";
import { loadMyRevenue } from "@/app/provider/revenue/actions";
import { formatWon } from "@/lib/format";
import type { ProviderMotion } from "@/lib/motion";
import type { SalesSummary } from "@/lib/revenue";
import PipelineBoard from "@/app/ui/pipeline-board";

export default function ProviderStatus() {
  const { user } = useCurrentUser();
  const name = user?.name ?? "";
  const [data, setData] = useState<{ name: string; videos: ProviderMotion[] | null; revenue: SalesSummary | null } | null>(
    null,
  );

  useEffect(() => {
    if (!name) return;
    let alive = true;
    Promise.all([loadMyVideos(name), loadMyRevenue(name)]).then(([videos, revenue]) => {
      if (alive) setData({ name, videos, revenue });
    });
    return () => {
      alive = false;
    };
  }, [name]);

  if (!data || data.name !== name) {
    return <p className="glass rounded-2xl p-5 text-sm text-slate-600">내 영상 처리 현황을 불러오는 중…</p>;
  }
  if (!data.videos || !data.revenue) {
    return <p className="glass rounded-2xl p-5 text-sm text-rose-700">현황을 불러오지 못했어요. 잠시 후 다시 열어 주세요.</p>;
  }

  const count = (status: ProviderMotion["status"]) => data.videos!.filter((v) => v.status === status).length;
  return (
    <PipelineBoard
      title="내 영상 처리 현황"
      stages={[
        { label: "AI 촬영 기준 검사 통과", count: count("checked"), hint: "운영자 검수를 기다려요" },
        { label: "운영자 승인", count: count("approved"), hint: "AI 정형화를 기다려요" },
        { label: "AI 정형화 완료", count: count("formatted"), hint: "가격을 정하고 판매 승인을 기다려요" },
        { label: "판매 중", count: count("on_sale"), hint: "팔리면 70%가 내 수익이에요" },
      ]}
      stats={[
        { label: "올린 영상", value: `${data.videos.length}개` },
        { label: "반려", value: `${count("rejected")}개` },
        { label: "판매 건수", value: `${data.revenue.count}건` },
        { label: "내 수익 (70%)", value: formatWon(data.revenue.provider) },
      ]}
      note="반려된 영상은 '내 영상'에서 사유를 확인할 수 있어요."
    />
  );
}
