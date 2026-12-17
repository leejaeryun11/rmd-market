"use server";

// 로그인(아이디·비밀번호 확인 후 로그인 표 쿠키 발급)과 로그아웃 서버 함수

import { cookies } from "next/headers";
import { createSessionToken, findAccountRole, SESSION_MS, type LoginRole } from "@/lib/auth-token";
import { getAccounts, getAuthSecret, SESSION_COOKIE } from "@/lib/server/role";
import { tooMany } from "@/lib/server/rate-limit";

type Result = { ok: true; role: LoginRole; displayName: string } | { ok: false; message: string };

// 로그인한 운영자·구매자를 화면 위쪽에 부를 이름. 아이디 대신 이 이름을 보여 준다 (없으면 아이디)
function displayName(id: unknown): string {
  const name = process.env.ACCOUNT_DISPLAY_NAME?.trim();
  return (name || String(id ?? "").trim()).slice(0, 20);
}

// 비밀번호를 하나씩 넣어 보는 공격을 늦추기 위해, 틀렸을 때는 잠시 기다렸다가 답한다
const FAIL_DELAY_MS = 800;

export async function login(id: unknown, password: unknown): Promise<Result> {
  const secret = getAuthSecret();
  const accounts = getAccounts();
  if (!secret || accounts.length === 0) {
    console.error("로그인: AUTH_SECRET 또는 로그인 계정 환경 변수가 설정되지 않았습니다.");
    return { ok: false, message: "로그인이 아직 준비되지 않았어요." };
  }
  if (await tooMany("login", 10, 10 * 60 * 1000)) {
    return { ok: false, message: "너무 많이 시도했어요. 10분 뒤에 다시 해 주세요." };
  }
  const role = findAccountRole(id, password, accounts);
  if (!role) {
    await new Promise((r) => setTimeout(r, FAIL_DELAY_MS));
    return { ok: false, message: "아이디 또는 비밀번호가 맞지 않아요." };
  }

  (await cookies()).set(SESSION_COOKIE, createSessionToken(role, secret), {
    httpOnly: true, // 브라우저 코드로 읽거나 바꿀 수 없게
    secure: process.env.NODE_ENV === "production", // 배포 주소(https)에서만 보내게
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_MS / 1000,
  });
  return { ok: true, role, displayName: displayName(id) };
}

export async function logout(): Promise<void> {
  (await cookies()).delete(SESSION_COOKIE);
}
