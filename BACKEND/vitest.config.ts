import { defineConfig } from "vitest/config";

// اختبارات الخادم: قاعدة بيانات MongoDB مؤقتة في الذاكرة (لا تلمس قاعدة البيانات الحقيقية)
export default defineConfig({
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts"],
    globalSetup: ["tests/globalSetup.ts"],
    setupFiles: ["tests/setup.ts"],
    // أول تشغيل ينزّل نسخة MongoDB المؤقتة، فقد يأخذ وقتًا
    hookTimeout: 120_000,
    testTimeout: 20_000,
  },
});
