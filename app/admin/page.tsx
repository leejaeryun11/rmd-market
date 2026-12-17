// 운영자 첫 화면: 아이콘 메뉴 3개와 전체 처리 현황

import { Suspense } from "react";
import RoleHome from "@/app/ui/role-home";
import AdminStatus from "./ui/admin-status";

export default function AdminPage() {
  return (
    <RoleHome
      role="admin"
      menus={[
        { title: "검수 대기 영상", description: "AI 검사를 통과한 영상을 승인하거나 반려해요.", href: "/admin/review", icon: "review" },
        { title: "AI 정형화 센터", description: "원터치 AI ① 벡터 추출 · AI ② 로봇 데이터 변환 후 판매 승인해요.", href: "/admin/format", icon: "format" },
        { title: "판매 현황", description: "전체 판매와 30% 수익을 봐요.", href: "/admin/sales", icon: "sales" },
      ]}
      aside={
        <Suspense fallback={<p className="glass rounded-2xl p-5 text-sm text-slate-400">처리 현황을 불러오는 중…</p>}>
          <AdminStatus />
        </Suspense>
      }
    />
  );
}
