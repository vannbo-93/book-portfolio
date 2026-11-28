/** @format */
import { defineConfig } from "vitest/config";

// اختبارات الوحدة فقط (src/**/*.test.ts). اختبارات E2E في مجلد e2e يشغّلها Playwright لا Vitest
export default defineConfig({
  test: {
    include: ["src/**/*.test.ts"],
  },
});
