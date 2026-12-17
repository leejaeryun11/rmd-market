// 테스트 도구(Vitest) 설정: "@/..." 경로 별칭을 프로젝트 맨 위 폴더로 연결한다

import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: { "@": fileURLToPath(new URL("./", import.meta.url)) },
  },
  test: {
    include: ["tests/**/*.test.ts"],
  },
});
