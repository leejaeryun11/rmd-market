// 로그인 확인과 로그인 표 검사

import { describe, expect, it } from "vitest";
import { createSessionToken, findAccountRole, SESSION_MS, verifySessionToken, type Account } from "@/lib/auth-token";

const SECRET = "test-secret-0123456789";
const NOW = 1_800_000_000_000;
const ACCOUNTS: Account[] = [
  { role: "admin", id: "admin-id", password: "admin-pw" },
  { role: "buyer", id: "buyer-id", password: "buyer-pw" },
];

describe("로그인", () => {
  it("아이디·비밀번호가 맞으면 그 계정의 역할을 돌려준다", () => {
    expect(findAccountRole("admin-id", "admin-pw", ACCOUNTS)).toBe("admin");
    expect(findAccountRole(" buyer-id ", "buyer-pw", ACCOUNTS)).toBe("buyer");
  });

  it("틀리거나 다른 계정의 비밀번호를 섞으면 거절한다", () => {
    expect(findAccountRole("admin-id", "buyer-pw", ACCOUNTS)).toBeNull();
    expect(findAccountRole("admin-id", "", ACCOUNTS)).toBeNull();
    expect(findAccountRole(123, "admin-pw", ACCOUNTS)).toBeNull();
  });
});

describe("로그인 표", () => {
  it("서버가 만든 표는 그 역할로 통과한다", () => {
    expect(verifySessionToken(createSessionToken("admin", SECRET, NOW), SECRET, NOW)).toBe("admin");
    expect(verifySessionToken(createSessionToken("buyer", SECRET, NOW), SECRET, NOW)).toBe("buyer");
  });

  it("역할을 바꿔치기하면 막는다", () => {
    const token = createSessionToken("buyer", SECRET, NOW);
    expect(verifySessionToken(token.replace(/^buyer/, "admin"), SECRET, NOW)).toBeNull();
  });

  it("만료됐거나 다른 비밀 값으로 만든 표는 막는다", () => {
    const token = createSessionToken("admin", SECRET, NOW);
    expect(verifySessionToken(token, SECRET, NOW + SESSION_MS + 1)).toBeNull();
    expect(verifySessionToken(token, "other-secret-0123456789", NOW)).toBeNull();
    expect(verifySessionToken(undefined, SECRET, NOW)).toBeNull();
  });
});
