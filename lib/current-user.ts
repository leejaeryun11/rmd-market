// 로그인 대신 쓰는 "역할 선택" 정보를 브라우저(localStorage)에 보관하고 읽는 도구 모음.
// 브라우저 전용이라 서버 코드에서 불러오면 빌드가 실패하도록 막아 둔다.

import "client-only";
import { useMemo, useSyncExternalStore } from "react";
import { parseUser, ROLE_COOKIE, type CurrentUser, type Role } from "@/lib/roles";

const STORAGE_KEY = "rmd-current-user";
// 같은 탭 안에서 값이 바뀐 것을 알리기 위한 이벤트 이름
const CHANGE_EVENT = "rmd-user-change";

// 역할 쿠키 보관 기간 (1년)
const COOKIE_MAX_AGE = 60 * 60 * 24 * 365;

// 서버가 읽는 역할 쿠키를 맞춘다. null이면 지운다
function writeRoleCookie(role: Role | null) {
  document.cookie = role
    ? `${ROLE_COOKIE}=${role}; path=/; max-age=${COOKIE_MAX_AGE}; samesite=lax`
    : `${ROLE_COOKIE}=; path=/; max-age=0; samesite=lax`;
}

// 지금 브라우저에 있는 역할 쿠키 값
export function readRoleCookie(): string | null {
  const found = document.cookie.split("; ").find((c) => c.startsWith(`${ROLE_COOKIE}=`));
  return found ? found.slice(ROLE_COOKIE.length + 1) || null : null;
}

// 역할 쿠키가 고른 역할과 다르면 맞춘다 (쿠키가 생기기 전에 역할을 고른 경우 대비). 바꿨으면 true
export function syncRoleCookie(user: CurrentUser): boolean {
  if (readRoleCookie() === user.role) return false;
  writeRoleCookie(user.role);
  return true;
}

export function saveUser(user: CurrentUser) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(user));
  writeRoleCookie(user.role);
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

export function clearUser() {
  localStorage.removeItem(STORAGE_KEY);
  writeRoleCookie(null);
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
