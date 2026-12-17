// 운영자 비밀번호 확인과 운영자 표(세션 쿠키 값) 만들기·검사 (서버 전용 계산, 보안 점검 C6)
// 표 모양: "만료시각(밀리초).서명". 서명은 비밀번호에서 만든 열쇠로 만료시각에 붙인 HMAC이라,
// 브라우저에서 값을 꾸며 내거나 만료시각을 늘리면 서명이 맞지 않아 운영자로 인정되지 않는다.

import { createHash, createHmac, timingSafeEqual } from "node:crypto";

// 운영자 표 유효 시간 (12시간)
export const ADMIN_SESSION_MS = 12 * 60 * 60 * 1000;
// 너무 짧은 비밀번호는 쓰지 않는다
export const ADMIN_PASSWORD_MIN = 12;

function sha256(text: string): Buffer {
  return createHash("sha256").update(text).digest();
}

// 길이가 달라도 같은 시간이 걸리게 비교한다 (글자 비교 시간으로 비밀번호를 알아내지 못하게)
function sameText(a: string, b: string): boolean {
  return timingSafeEqual(sha256(a), sha256(b));
}

function sign(expiresAt: number, password: string): string {
  const key = sha256(`rmd-admin-session:${password}`);
  return createHmac("sha256", key).update(String(expiresAt)).digest("base64url");
}

export function isUsablePassword(password: string | undefined): password is string {
  return typeof password === "string" && password.length >= ADMIN_PASSWORD_MIN;
}

export function checkAdminPassword(input: unknown, password: string): boolean {
  return typeof input === "string" && input.length <= 200 && sameText(input, password);
}

export function createAdminToken(password: string, now = Date.now()): string {
  const expiresAt = now + ADMIN_SESSION_MS;
  return `${expiresAt}.${sign(expiresAt, password)}`;
}

export function verifyAdminToken(token: string | undefined, password: string, now = Date.now()): boolean {
  if (!token) return false;
  const [expires, signature, extra] = token.split(".");
  if (extra !== undefined || !expires || !signature || !/^\d+$/.test(expires)) return false;
  const expiresAt = Number(expires);
  if (expiresAt <= now || expiresAt > now + ADMIN_SESSION_MS) return false;
  return sameText(signature, sign(expiresAt, password));
}
