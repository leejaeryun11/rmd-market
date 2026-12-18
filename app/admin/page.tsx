// 운영자 첫 화면: 아이콘 메뉴(검수·AI 정형화·상품 관리·원본 보관함·판매 현황)와 전체 처리 현황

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
        { title: "판매 상품·패키지 관리", description: "판매 중인 상품을 고치고, 묶음 패키지를 추가·수정·삭제해요.", href: "/admin/products", icon: "products" },
        { title: "원본 영상 보관함", description: "실제 원본을 보고 내려받고, 영구 보관을 정해요.", href: "/admin/archive", icon: "archive" },
        { title: "판매 현황", description: "전체 판매와 30% 수익을 봐요.", href: "/admin/sales", icon: "sales" },
      ]}
      aside={
        <Suspense fallback={<p className="glass rounded-2xl p-5 text-sm text-slate-600">처리 현황을 불러오는 중…</p>}>
          <AdminStatus />
        </Suspense>
      }
    />
  );
}
