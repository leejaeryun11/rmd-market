// 운영자 비밀번호·운영자 표 검사 (보안 점검 C6)

import { describe, expect, it } from "vitest";
import { ADMIN_SESSION_MS, checkAdminPassword, createAdminToken, isUsablePassword, verifyAdminToken } from "@/lib/admin-token";

const PASSWORD = "test-password-1234";
const NOW = 1_800_000_000_000;

describe("운영자 표", () => {
  it("서버가 만든 표는 통과한다", () => {
    expect(verifyAdminToken(createAdminToken(PASSWORD, NOW), PASSWORD, NOW + 1000)).toBe(true);
  });

  it("꾸민 값, 만료 시각을 늘린 값, 다른 비밀번호로 만든 값은 막는다", () => {
    const token = createAdminToken(PASSWORD, NOW);
    const [, sig] = token.split(".");
    expect(verifyAdminToken("admin", PASSWORD, NOW)).toBe(false);
    expect(verifyAdminToken(undefined, PASSWORD, NOW)).toBe(false);
    expect(verifyAdminToken(`${NOW + ADMIN_SESSION_MS * 2}.${sig}`, PASSWORD, NOW)).toBe(false);
    expect(verifyAdminToken(createAdminToken("other-password-999", NOW), PASSWORD, NOW)).toBe(false);
  });

  it("12시간이 지나면 막는다", () => {
    expect(verifyAdminToken(createAdminToken(PASSWORD, NOW), PASSWORD, NOW + ADMIN_SESSION_MS + 1)).toBe(false);
  });
});

describe("운영자 비밀번호", () => {
  it("맞는 비밀번호만 통과하고, 짧은 비밀번호는 쓰지 않는다", () => {
    expect(checkAdminPassword(PASSWORD, PASSWORD)).toBe(true);
    expect(checkAdminPassword("wrong", PASSWORD)).toBe(false);
    expect(checkAdminPassword(123, PASSWORD)).toBe(false);
    expect(isUsablePassword("short")).toBe(false);
    expect(isUsablePassword(undefined)).toBe(false);
  });
});
