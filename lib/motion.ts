// 동작 데이터의 모양과, 구매자에게 내보내도 되는 정보만 골라내는 안전장치
//
// PRD 7번 원칙: 원본 영상은 운영자만 볼 수 있다. 구매자에게는 원본 영상을 보여 주지 않는다.
// 로그인이 없는 실습(PRD 6번)이라 누가 서버 API를 부르는지는 가려낼 수 없다.
// 그래서 구매자 쪽으로 나가는 응답은 반드시 toBuyerMotions()를 거쳐,
// 판매 중인 데이터의 허용된 칸만 내보낸다. 새 칸을 추가해도 여기서 고르지 않으면 나가지 않는다.

// 동작 데이터의 처리 상태 (PLAN 세부 단계: 검사 통과 → 승인 → 정형화 완료 → 판매 중 / 반려)
export type MotionStatus = "checked" | "approved" | "formatted" | "on_sale" | "rejected";

// 저장소에 보관하는 동작 데이터 전체 (운영자와 서버 코드만 다룬다)
export type Motion = {
  id: string;
  name: string;
  description: string;
  supportedRobots: string[];
  price: number | null; // 운영자가 정하기 전에는 비어 있다
  status: MotionStatus;
  providerName: string; // 영상 제공자 이름 (구매자에게 보내지 않는다)
  videoPath: string | null; // 원본 영상 위치 (운영자 전용, 구매자에게 절대 보내지 않는다)
  rejectReason: string | null; // 반려 사유 (영상 제공자와 운영자만 본다)
  createdAt: string; // 올린 날짜 (ISO 형식)
};

// 구매자에게 보내도 되는 정보
export type BuyerMotion = {
  id: string;
  name: string;
  description: string;
  supportedRobots: string[];
  price: number;
};

// 판매 중이고 가격이 정해진 동작만 남기고, 허용된 칸만 새로 담아 돌려준다
export function toBuyerMotions(motions: Motion[]): BuyerMotion[] {
  return motions
    .filter((m) => m.status === "on_sale" && m.price !== null)
    .map((m) => ({
      id: m.id,
      name: m.name,
      description: m.description,
      supportedRobots: [...m.supportedRobots],
      price: m.price as number,
    }));
}
