/** @format */
// هذا الملف يعمل في Node (process.env). لا يدخل في tsconfig.json الرئيسي عمدًا (بناء Render لا يفحص
// الاختبارات، انظر e2e/tsconfig.json)، فيفحصه المحرر بالإعداد الافتراضي، وTypeScript 6 لا يحمّل
// أنواع Node فيه تلقائيًا: هذا السطر يخبره بها
/// <reference types="node" />
import { defineConfig, devices } from "@playwright/test";

// اختبارات E2E: متصفح حقيقي يفتح الموقع ويتصرف كزائر أو كأدمن.
// Playwright يشغّل الخادمين بنفسه على منافذ خاصة بالاختبار (لا تتعارض مع npm run dev):
//   الخادم 4100: BACKEND بقاعدة بيانات مؤقتة وبيانات ثابتة (BACKEND/tests/e2e-server.ts)
//   الواجهة 5174: Vite متصلة بذلك الخادم
// التشغيل: npm run e2e   ·   بواجهة مرئية: npm run e2e:ui   ·   التقرير: npx playwright show-report
const API_PORT = 4100;
const WEB_PORT = 5174;
const WEB_URL = `http://localhost:${WEB_PORT}`;

export default defineConfig({
  testDir: "e2e",
  // الاختبارات تشترك في نفس قاعدة البيانات: واحدًا تلو الآخر
  fullyParallel: false,
  workers: 1,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL: WEB_URL,
    // "تقليل الحركة": شاشة الدخول والانتقالات أقصر، فالاختبار أسرع وأثبت
    reducedMotion: "reduce",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    // الموقع مصمم للهاتف أولًا: نفس اختبارات الزوار بحجم آيفون (بمتصفح Chromium)
    {
      name: "mobile",
      use: { ...devices["iPhone 13"], browserName: "chromium" },
      grepInvert: /@desktop-only/,
    },
  ],
  webServer: [
    {
      command: "npm --prefix ../BACKEND run e2e:server",
      url: `http://localhost:${API_PORT}/api/health`,
      env: { E2E_API_PORT: String(API_PORT), E2E_CLIENT_URL: WEB_URL },
      // خادم جديد في كل تشغيل: حدود محاولات الدخول والرسائل تبدأ من الصفر
      reuseExistingServer: false,
      timeout: 120_000,
    },
    {
      // نسخة البناء الحقيقية (مثل الموقع المنشور) لا خادم التطوير: فيها سياسة الأمان (CSP)،
      // فيفشل الاختبار إن منعت السياسة شيئًا يحتاجه الموقع
      command: `npx vite build && npx vite preview --port ${WEB_PORT} --strictPort`,
      url: WEB_URL,
      env: { VITE_API_URL: `http://localhost:${API_PORT}` },
      reuseExistingServer: false,
      timeout: 120_000,
    },
  ],
});
