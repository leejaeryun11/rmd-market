// 서버에서 지금 요청한 사람이 운영자인지 확인한다.
// 사용자 요청으로 운영자 비밀번호를 없앴다: 첫 화면에서 운영자 역할을 고르면 생기는 역할 쿠키(rmd-role)가 admin이면 운영자로 본다.
// 화면의 역할 확인만 믿지 않고, 운영자 데이터를 내보내거나 운영자 기능을 실행하기 전에 서버에서 이 함수로 한 번 더 확인한다.

import "server-only";
import { cookies } from "next/headers";
import { ROLE_COOKIE } from "@/lib/roles";

export async function isAdminRequest(): Promise<boolean> {
  return (await cookies()).get(ROLE_COOKIE)?.value === "admin";
}

export const ADMIN_ONLY_MESSAGE = "운영자 역할로 들어와야 할 수 있어요. 첫 화면에서 운영자를 골라 주세요.";
