// 서버에서 지금 요청한 사람의 로그인 역할을 확인한다.
// 운영자와 구매자는 /login에서 아이디·비밀번호를 맞게 넣으면 서버가 서명한 로그인 표(httpOnly 쿠키)를 받는다.
// 화면의 역할 확인만 믿지 않고, 운영자·구매자 데이터를 내보내거나 기능을 실행하기 전에 서버에서 이 함수로 한 번 더 확인한다.
// 아이디·비밀번호와 서명용 비밀 값은 코드가 아니라 환경 변수(.env, Vercel)에 둔다 (공개 저장소에 보이지 않게).

import "server-only";
import { cookies } from "next/headers";
import { connection } from "next/server";
import { isUsableSecret, verifySessionToken, type Account, type LoginRole } from "@/lib/auth-token";

export const SESSION_COOKIE = "rmd-session";

export function getAuthSecret(): string | null {
  const secret = process.env.AUTH_SECRET;
  return isUsableSecret(secret) ? secret : null;
}

// 환경 변수에 설정된 로그인 계정 목록
export function getAccounts(): Account[] {
  const list: Account[] = [];
  const add = (role: LoginRole, id?: string, password?: string) => {
    if (id && password) list.push({ role, id, password });
  };
  add("admin", process.env.ADMIN_LOGIN_ID, process.env.ADMIN_LOGIN_PASSWORD);
  add("buyer", process.env.BUYER_LOGIN_ID, process.env.BUYER_LOGIN_PASSWORD);
  return list;
}

// 지금 로그인한 역할. 로그인하지 않았거나 표가 틀리면 null
export async function getSessionRole(): Promise<LoginRole | null> {
  const secret = getAuthSecret();
  if (!secret) return null;
  await connection(); // 만료 시각을 지금 시각과 비교하므로 요청 때마다 확인한다
  return verifySessionToken((await cookies()).get(SESSION_COOKIE)?.value, secret);
}

export async function isAdminRequest(): Promise<boolean> {
  return (await getSessionRole()) === "admin";
}

export async function isBuyerRequest(): Promise<boolean> {
  return (await getSessionRole()) === "buyer";
}

export const ADMIN_ONLY_MESSAGE = "운영자로 로그인해야 할 수 있어요. 로그인 화면에서 다시 로그인해 주세요.";
