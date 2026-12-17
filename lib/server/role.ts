// 서버에서 지금 요청한 사람이 고른 역할을 확인한다 (역할 쿠키, lib/roles.ts의 ROLE_COOKIE)
// 로그인이 없는 실습이라 누구나 운영자 역할을 고를 수 있다(PRD 6번). 이 확인은 다른 역할로 들어온 사람에게
// 운영자 데이터(원본 영상 주소 등)가 내려가거나, 화면 밖에서 운영자 기능을 부르는 것을 막기 위한 것이다.

import "server-only";
import { cookies } from "next/headers";
import { isRole, ROLE_COOKIE, type Role } from "@/lib/roles";

export async function getRequestRole(): Promise<Role | null> {
  const value = (await cookies()).get(ROLE_COOKIE)?.value;
  return isRole(value) ? value : null;
}

export async function isAdminRequest(): Promise<boolean> {
  return (await getRequestRole()) === "admin";
}

export const ADMIN_ONLY_MESSAGE = "운영자 역할로 들어와야 할 수 있어요. 첫 화면에서 운영자를 골라 주세요.";
