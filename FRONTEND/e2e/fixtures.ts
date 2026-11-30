/** @format */
import { test as base, expect, type Page } from "@playwright/test";

// القيم نفسها في BACKEND/tests/e2e-server.ts
export const API = "http://localhost:4100";
export const ADMIN = { email: "e2e@example.com", password: "e2e-password-123" };

// كل اختبار يحصل على صفحة:
//   1) بعد إعادة البيانات إلى حالتها الأولى (لا يتأثر اختبار بما فعله الذي قبله)
//   2) بلا إنترنت: أي طلب خارج localhost يُمنع (Cloudinary، Unsplash...)، فالنتيجة ثابتة دائمًا
//   3) أي خطأ JavaScript في الصفحة، أو رد 500 فما فوق من الـ API، يُفشل الاختبار
export const test = base.extend<{ errors: string[] }>({
  // auto: يعمل في كل اختبار، حتى الذي لا يطلب errors
  errors: [
    async ({ page }, use) => {
      const errors: string[] = [];
      page.on("pageerror", (err) => errors.push(err.message));
      // خطأ في الخادم قد تتعامل معه الواجهة بصمت (قائمة فارغة مثلًا) فيمر الاختبار.
      // 500 فما فوق فقط: 400 و401 و404 متوقعة في بعض الاختبارات (كلمة سر خاطئة، صفحة غير موجودة)
      page.on("response", (res) => {
        if (res.url().startsWith(API) && res.status() >= 500)
          errors.push(`${res.status()} ${res.request().method()} ${res.url()}`);
      });
      // ما تمنعه سياسة الأمان (CSP) يظهر في الـ console فقط، لا كخطأ JavaScript
      page.on("console", (msg) => {
        if (
          msg.type() === "error" &&
          /Content Security Policy/i.test(msg.text())
        )
          errors.push(msg.text());
      });
      await use(errors);
      expect(errors, "JavaScript or server errors in the page").toEqual([]);
    },
    { auto: true },
  ],
  page: async ({ page, request }, use) => {
    // إن فشلت إعادة البيانات يتوقف الاختبار هنا برسالة واضحة، لا لاحقًا ببيانات اختبار سابق
    const reset = await request.post(`${API}/__e2e/reset`);
    expect(reset.ok(), "E2E data reset failed").toBe(true);
    await page.route(/^https?:\/\/(?!localhost[:/])/, (route) => route.abort());
    await use(page);
  },
});

export { expect };

// فتح صفحة من الموقع وانتظار انتهاء التحميل وشاشة الدخول السوداء.
// أولًا علامة إيجابية: الصفحة نفسها (main) أو رسالة الفشل. بدونها ينجح فحص الغياب فورًا
// أثناء شاشة التحميل، قبل أن تظهر رسالة الفشل أو شاشة الدخول أصلًا
export const open = async (page: Page, path: string) => {
  await page.goto(path);
  const failed = page.getByText("Couldn’t load the site");
  await expect(page.locator("main").or(failed)).toBeVisible({
    timeout: 15_000,
  });
  await expect(failed, "the site content failed to load").toHaveCount(0);
  await expect(page.locator("[data-intro]")).toHaveCount(0, {
    timeout: 15_000,
  });
};
