/** @format */

import { defineConfig, loadEnv, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

// ===== سياسة أمان المحتوى (CSP) =====
// تخبر المتصفح بالأماكن الوحيدة المسموح أن يحمّل منها الموقع سكربتات وصورًا وطلبات.
// لو دخل سكربت خبيث إلى الصفحة يومًا، لا يستطيع التشغيل ولا إرسال البيانات إلى خادم غريب.
// تُضاف عند البناء فقط: Vite أثناء التطوير يحقن سكربتًا داخل الصفحة (React Refresh) ستمنعه السياسة.
// عند إضافة مصدر جديد (خطوط Google، فيديو YouTube...) أضفه هنا، وإلا لن يظهر على الموقع.
export const contentSecurityPolicy = (apiUrl: string) =>
  [
    "default-src 'self'",
    "script-src 'self'", // سكربتات الموقع فقط: لا سكربت داخل الصفحة ولا من موقع آخر
    // 'unsafe-inline' للأنماط فقط: مكتبة motion تضيف <style> أثناء الحركة. أقل خطرًا بكثير من السكربتات
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: https://res.cloudinary.com",
    "media-src 'self' https://res.cloudinary.com",
    "font-src 'self' data:",
    `connect-src 'self' ${new URL(apiUrl).origin}`, // الطلبات: الخادم فقط
    "object-src 'none'",
    "frame-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "upgrade-insecure-requests",
  ].join("; ");

const csp = (apiUrl: string): Plugin => ({
  name: "content-security-policy",
  apply: "build",
  transformIndexHtml: () => [
    {
      tag: "meta",
      attrs: {
        "http-equiv": "Content-Security-Policy",
        content: contentSecurityPolicy(apiUrl),
      },
      injectTo: "head-prepend", // قبل أي سكربت أو رابط في الصفحة
    },
  ],
});

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  const apiUrl = env.VITE_API_URL || "http://localhost:4000"; // نفس الافتراضي في src/lib/api.ts
  return { plugins: [react(), tailwindcss(), csp(apiUrl)] };
});
