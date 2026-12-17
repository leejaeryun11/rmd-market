"use server";

// 운영자 비밀번호 확인(들어가기)과 나가기 서버 함수 (보안 점검 C6)

import { refresh } from "next/cache";
import { cookies } from "next/headers";
import { ADMIN_SESSION_MS, checkAdminPassword, createAdminToken } from "@/lib/admin-token";
import { ADMIN_SESSION_COOKIE, getAdminPassword } from "@/lib/server/role";
import { tooMany } from "@/lib/server/rate-limit";

type Result = { ok: true } | { ok: false; message: string };

// 비밀번호를 하나씩 넣어 보는 공격을 늦추기 위해, 틀렸을 때는 잠시 기다렸다가 답한다
const FAIL_DELAY_MS = 1000;

export async function adminLogin(password: unknown): Promise<Result> {
  const expected = getAdminPassword();
  if (!expected) {
    console.error("ADMIN_PASSWORD 환경 변수가 없거나 12자보다 짧아 운영자로 들어올 수 없습니다.");
    return { ok: false, message: "운영자 비밀번호가 아직 설정되지 않았어요." };
  }
  if (await tooMany("admin-login", 10, 10 * 60 * 1000)) {
    return { ok: false, message: "너무 많이 시도했어요. 10분 뒤에 다시 해 주세요." };
  }
  if (!checkAdminPassword(password, expected)) {
    await new Promise((r) => setTimeout(r, FAIL_DELAY_MS));
    return { ok: false, message: "비밀번호가 맞지 않아요." };
  }

  (await cookies()).set(ADMIN_SESSION_COOKIE, createAdminToken(expected), {
    httpOnly: true, // 브라우저 코드로 읽거나 바꿀 수 없게
    secure: process.env.NODE_ENV === "production", // 배포 주소(https)에서만 보내게
    sameSite: "lax",
    path: "/",
    maxAge: ADMIN_SESSION_MS / 1000,
  });
  refresh();
  return { ok: true };
}

export async function adminLogout(): Promise<void> {
  (await cookies()).delete(ADMIN_SESSION_COOKIE);
}
