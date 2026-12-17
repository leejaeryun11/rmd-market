// 영상 제공자 첫 화면

import RoleHome from "@/app/ui/role-home";

export default function ProviderPage() {
  return (
    <RoleHome
      role="provider"
      menus={[
        { title: "영상 올리기", description: "촬영 기준을 확인하고 동작 영상을 올려요.", href: "/provider/upload" },
        { title: "내 영상", description: "올린 영상의 검수 상태와 반려 사유를 봐요.", href: "/provider/videos" },
        { title: "수익 내역", description: "내 동작의 판매 실적과 70% 수익을 봐요.", href: "/provider/revenue" },
      ]}
    />
  );
}
