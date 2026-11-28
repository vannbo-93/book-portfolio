/** @format */
import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";

// اختبارات Vitest. اختبارات E2E في مجلد e2e يشغّلها Playwright لا Vitest.
//   unit:       الدوال (src/**/*.test.ts) في Node، أسرع
//   components: المكونات (src/**/*.test.tsx) في متصفح محاكى (jsdom) مع Testing Library وMSW
export default defineConfig({
  plugins: [react()],
  test: {
    projects: [
      {
        extends: true,
        test: {
          name: "unit",
          include: ["src/**/*.test.ts"],
          environment: "node",
          setupFiles: ["src/test/msw.ts"],
        },
      },
      {
        extends: true,
        test: {
          name: "components",
          include: ["src/**/*.test.tsx"],
          environment: "jsdom",
          setupFiles: ["src/test/msw.ts", "src/test/setup.ts"],
        },
      },
    ],
    // npm run coverage: أي سطر وأي فرع (if/else) لم يُنفَّذ في أي اختبار.
    // التقرير المفصل: coverage/index.html (الأحمر = لم يُختبر)
    coverage: {
      provider: "v8",
      include: ["src/**/*.{ts,tsx}"],
      exclude: ["src/**/*.test.{ts,tsx}", "src/test/**", "src/mocks/**"],
      reporter: ["text-summary", "html"],
      // حد أدنى على المنطق المهم فقط (الأقسام المتحركة والصفحات يغطيها E2E لا هذه الاختبارات).
      // إن نزلت تغطية أي ملف منها تحت الحد يفشل `npm run coverage` (وCI)
      thresholds: {
        "src/{lib/api,lib/image,lib/track,data/siteData}.ts": {
          lines: 80,
          branches: 75,
        },
        "src/{components/Contact,components/SiteDataProvider,admin/Login}.tsx":
          { lines: 80, branches: 75 },
      },
    },
  },
});
