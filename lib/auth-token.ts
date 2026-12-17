// 로그인 확인과 로그인 표(세션 쿠키 값) 만들기·검사 (서버 전용 계산)
// 표 모양: "역할.만료시각(밀리초).서명". 서명은 AUTH_SECRET으로 역할과 만료시각에 붙인 HMAC이라,
// 브라우저에서 역할을 바꾸거나 만료시각을 늘리면 서명이 맞지 않아 인정되지 않는다.

import { createHash, createHmac, timingSafeEqual } from "node:crypto";

// 로그인이 필요한 역할 (영상 제공자는 로그인 없이 이름만 넣는다)
export type LoginRole = "admin" | "buyer";

// 로그인 유지 시간 (12시간)
export const SESSION_MS = 12 * 60 * 60 * 1000;
// 서명용 비밀 값의 최소 길이
const SECRET_MIN = 16;

export type Account = { role: LoginRole; id: string; password: string };

function sha256(text: string): Buffer {
  return createHash("sha256").update(text).digest();
}

// 길이가 달라도 같은 시간이 걸리게 비교한다 (글자 비교 시간으로 비밀번호를 알아내지 못하게)
function sameText(a: string, b: string): boolean {
  return timingSafeEqual(sha256(a), sha256(b));
}

function sign(role: LoginRole, expiresAt: number, secret: string): string {
  return createHmac("sha256", secret).update(`${role}.${expiresAt}`).digest("base64url");
}

export function isUsableSecret(secret: string | undefined): secret is string {
  return typeof secret === "string" && secret.length >= SECRET_MIN;
}

// 아이디·비밀번호가 맞는 계정의 역할. 없으면 null (모든 계정을 끝까지 비교해 걸리는 시간이 같게 한다)
export function findAccountRole(id: unknown, password: unknown, accounts: Account[]): LoginRole | null {
  if (typeof id !== "string" || typeof password !== "string" || id.length > 100 || password.length > 200) return null;
  let found: LoginRole | null = null;
  for (const account of accounts) {
    const idOk = sameText(id.trim(), account.id);
    const pwOk = sameText(password, account.password);
    if (idOk && pwOk && found === null) found = account.role;
  }
  return found;
}

export function createSessionToken(role: LoginRole, secret: string, now = Date.now()): string {
  const expiresAt = now + SESSION_MS;
  return `${role}.${expiresAt}.${sign(role, expiresAt, secret)}`;
}

// 표가 올바르면 역할, 아니면 null
export function verifySessionToken(token: string | undefined, secret: string, now = Date.now()): LoginRole | null {
  if (!token) return null;
  const [role, expires, signature, extra] = token.split(".");
  if (extra !== undefined || !signature || !expires || !/^\d+$/.test(expires)) return null;
  if (role !== "admin" && role !== "buyer") return null;
  const expiresAt = Number(expires);
  if (expiresAt <= now || expiresAt > now + SESSION_MS) return null;
  return sameText(signature, sign(role, expiresAt, secret)) ? role : null;
}
