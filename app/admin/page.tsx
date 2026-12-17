// 운영자 첫 화면

import RoleHome from "@/app/ui/role-home";

export default function AdminPage() {
  return (
    <RoleHome
      role="admin"
      menus={[
        { title: "검수 대기 영상", description: "AI 검사를 통과한 영상을 승인하거나 반려해요.", href: "/admin/review" },
        { title: "정형화와 판매 등록", description: "승인한 영상을 정형화하고 가격을 정해 판매해요.", href: "/admin/format" },
        { title: "판매 현황", description: "전체 판매와 30% 수익을 봐요.", href: "/admin/sales" },
      ]}
    />
  );
}
