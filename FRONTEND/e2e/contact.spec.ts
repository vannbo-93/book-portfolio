/** @format */
import { ADMIN, API, expect, open, test } from "./fixtures";

// نموذج التواصل من أوله لآخره: الزائر يكتب ← الخادم يحفظ ← الرسالة تصل لصندوق الأدمن
// (حد الخادم 5 رسائل في الساعة: هذا الملف يرسل رسالة واحدة لكل حجم شاشة)
test.describe("contact form", () => {
  test("empty form is not sent", async ({ page }) => {
    // نتحقق من السبب لا من غياب النتيجة: غياب رسالة الشكر وحده ينجح فورًا،
    // حتى لو أُرسل النموذج فعلًا (رد الخادم 400 لا يُظهر رسالة الشكر أصلًا)
    let sent = false;
    await page.route(/\/api\/contact$/, (route) => {
      sent = true;
      return route.abort();
    });
    await open(page, "/contact");
    await page.getByRole("button", { name: "[ Submit ]" }).click();

    // حقول required: المتصفح يعتبر الحقل ناقصًا ويمنع الإرسال
    await expect
      .poll(() =>
        page
          .getByLabel("Name")
          .evaluate((el) => (el as HTMLInputElement).validity.valueMissing),
      )
      .toBe(true);
    await expect(page.getByLabel("Name")).toBeFocused(); // المتصفح نقل المؤشر إلى أول حقل ناقص
    expect(sent, "the empty form reached the server").toBe(false);
  });

  test("a visitor sends a message and it reaches the admin inbox", async ({
    page,
    request,
  }) => {
    await open(page, "/contact");
    await page.getByLabel("Name").fill("Sara E2E");
    await page.getByLabel("Email").fill("sara@example.com");
    await page.getByLabel("Topic").selectOption("General question");
    await page
      .getByLabel("Your message")
      .fill("Hello, I would like a cover for my book.");
    await page.getByRole("button", { name: "[ Submit ]" }).click();

    await expect(
      page.getByText("Thank you — your message was sent."),
    ).toBeVisible();

    // التأكد من الخادم نفسه: الرسالة محفوظة وغير مقروءة
    // كل طلب يُفحص قبل قراءته: دخول فاشل (مثل 429) يظهر هنا بوضوح، لا كـ "unread: undefined"
    const login = await request.post(`${API}/api/auth/login`, { data: ADMIN });
    expect(login.status(), "admin login").toBe(200);
    const res = await request.get(`${API}/api/admin/messages`);
    expect(res.status(), "admin messages").toBe(200);
    const { messages, unread } = await res.json();
    expect(unread).toBe(1);
    expect(messages[0]).toMatchObject({
      name: "Sara E2E",
      email: "sara@example.com",
    });
  });
});
