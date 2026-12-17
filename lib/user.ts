// 로그인 대신 쓰는 "역할 선택" 정보를 브라우저(localStorage)에 보관하고 읽는 도구 모음

import { useMemo, useSyncExternalStore } from "react";

export type Role = "provider" | "buyer" | "admin";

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

const STORAGE_KEY = "rmd-current-user";
// 같은 탭 안에서 값이 바뀐 것을 알리기 위한 이벤트 이름
const CHANGE_EVENT = "rmd-user-change";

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

export function saveUser(user: CurrentUser) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(user));
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

export function clearUser() {
  localStorage.removeItem(STORAGE_KEY);
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

function subscribe(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(CHANGE_EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(CHANGE_EVENT, onChange);
  };
}

// 화면에서 현재 사용자 정보를 읽는 훅.
// ready가 false면 아직 브라우저 값을 읽기 전(서버 렌더링 중)이다.
export function useCurrentUser(): { user: CurrentUser | null; ready: boolean } {
  const raw = useSyncExternalStore(
    subscribe,
    () => localStorage.getItem(STORAGE_KEY) ?? "",
    () => null,
  );
  const user = useMemo(() => parseUser(raw), [raw]);
  return { user, ready: raw !== null };
}
