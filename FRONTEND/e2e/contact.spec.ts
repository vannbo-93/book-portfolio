/** @format */
import { ADMIN, API, expect, open, test } from "./fixtures";

// نموذج التواصل من أوله لآخره: الزائر يكتب ← الخادم يحفظ ← الرسالة تصل لصندوق الأدمن
// (حد الخادم 5 رسائل في الساعة: هذا الملف يرسل رسالة واحدة لكل حجم شاشة)
test.describe("contact form", () => {
  test("empty form is not sent", async ({ page }) => {
    await open(page, "/contact");
    await page.getByRole("button", { name: "[ Submit ]" }).click();
    // حقول required: المتصفح يمنع الإرسال
    await expect(
      page.getByText("Thank you — your message was sent."),
    ).toHaveCount(0);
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
    await request.post(`${API}/api/auth/login`, { data: ADMIN });
    const res = await request.get(`${API}/api/admin/messages`);
    const { messages, unread } = await res.json();
    expect(unread).toBe(1);
    expect(messages[0]).toMatchObject({
      name: "Sara E2E",
      email: "sara@example.com",
    });
  });
});
