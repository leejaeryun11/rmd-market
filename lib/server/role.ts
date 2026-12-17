// 서버에서 지금 요청한 사람이 운영자인지 확인한다 (보안 점검 C6).
// 첫 화면에서 운영자를 고르는 것만으로는 인정하지 않는다. 운영자 비밀번호(.env의 ADMIN_PASSWORD)를 맞게 넣었을 때
// 서버가 서명해 준 운영자 표(httpOnly 쿠키)가 있어야만 운영자 데이터를 내보내고 운영자 기능을 실행한다.

import "server-only";
import { cookies } from "next/headers";
import { connection } from "next/server";
import { isUsablePassword, verifyAdminToken } from "@/lib/admin-token";

export const ADMIN_SESSION_COOKIE = "rmd-admin-session";

export function getAdminPassword(): string | null {
  const password = process.env.ADMIN_PASSWORD;
  return isUsablePassword(password) ? password : null;
}

export async function isAdminRequest(): Promise<boolean> {
  const password = getAdminPassword();
  if (!password) return false; // 비밀번호가 설정되지 않았으면 아무도 운영자로 인정하지 않는다
  await connection(); // 만료 시각을 지금 시각과 비교하므로, 미리 만들어 두지 않고 요청 때마다 확인한다
  const token = (await cookies()).get(ADMIN_SESSION_COOKIE)?.value;
  return verifyAdminToken(token, password);
}

export const ADMIN_ONLY_MESSAGE = "운영자 비밀번호를 넣고 들어와야 할 수 있어요. 화면을 새로 고쳐 비밀번호를 넣어 주세요.";
