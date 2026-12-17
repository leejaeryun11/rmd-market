// 역할 종류와 역할별 안내 정보 (서버와 브라우저 어디서나 불러 써도 되는 순수한 값과 함수)

export type Role = "provider" | "buyer" | "admin";

// 고른 역할을 서버도 알 수 있게 담아 두는 쿠키 이름.
// 로그인이 없는 실습이라 보안 장치는 아니지만(누구나 역할을 고를 수 있다),
// 다른 역할로 들어온 사람에게 운영자 데이터가 내려가거나 운영자 기능이 실행되는 것은 서버에서 막는다.
export const ROLE_COOKIE = "rmd-role";

export type CurrentUser = {
  role: Role;
  name: string;
};

// 역할마다 화면에 보여 줄 이름, 설명, 첫 화면 주소
export const ROLE_INFO: Record<
  Role,
  { label: string; description: string; path: string }
> = {
  provider: {
    label: "영상 제공자",
    description: "촬영 기준에 맞춘 동작 영상을 올리고, 판매되면 수익의 70%를 받아요.",
    path: "/provider",
  },
  buyer: {
    label: "구매자",
    description: "로봇에 가르칠 동작 데이터를 찾아보고 구매해요.",
    path: "/buyer",
  },
  admin: {
    label: "운영자",
    description: "올라온 영상을 검수하고 정형화해 판매 목록에 올려요.",
    path: "/admin",
  },
};

export function isRole(value: unknown): value is Role {
  return value === "provider" || value === "buyer" || value === "admin";
}

// 저장된 문자열을 사용자 정보로 바꾼다. 형식이 틀리면 null
export function parseUser(raw: string | null): CurrentUser | null {
  if (!raw) return null;
  try {
    const data = JSON.parse(raw) as Partial<CurrentUser>;
    const name = typeof data.name === "string" ? data.name.trim() : "";
    if (!isRole(data.role) || name === "") return null;
    return { role: data.role, name };
  } catch {
    return null;
  }
}
