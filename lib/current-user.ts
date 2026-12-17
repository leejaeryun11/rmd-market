// 로그인 대신 쓰는 "역할 선택" 정보를 브라우저(localStorage)에 보관하고 읽는 도구 모음.
// 브라우저 전용이라 서버 코드에서 불러오면 빌드가 실패하도록 막아 둔다.

import "client-only";
import { useMemo, useSyncExternalStore } from "react";
import { parseUser, type CurrentUser } from "@/lib/roles";

const STORAGE_KEY = "rmd-current-user";
// 같은 탭 안에서 값이 바뀐 것을 알리기 위한 이벤트 이름
const CHANGE_EVENT = "rmd-user-change";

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
