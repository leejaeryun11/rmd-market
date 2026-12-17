// 구매자 첫 화면

import RoleHome from "@/app/ui/role-home";

export default function BuyerPage() {
  return (
    <RoleHome
      role="buyer"
      menus={[
        { title: "동작 검색", description: "\"컵 집기\"처럼 원하는 동작을 검색해요." },
        { title: "동작 목록", description: "판매 중인 동작 데이터를 둘러봐요." },
        { title: "3D 미리보기와 구매", description: "가상 형상의 움직임을 보고 데이터를 사요." },
      ]}
    />
  );
}
