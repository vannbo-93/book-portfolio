/** @format */
import { ADMIN, expect, open, test } from "./fixtures";
import type { Page } from "@playwright/test";

// لوحة التحكم: على شاشة الكمبيوتر فقط (@desktop-only)، فهكذا تُستعمل عادة،
// ولأن حد محاولات الدخول 10 كل 15 دقيقة
test.describe("admin dashboard @desktop-only", () => {
  const login = async (page: Page, password = ADMIN.password) => {
    await page.goto("/admin");
    await page.getByLabel("Email").fill(ADMIN.email);
    await page.getByLabel("Password").fill(password);
    await page.getByRole("button", { name: "Sign in" }).click();
  };

  test("a wrong password shows an error", async ({ page }) => {
    await login(page, "wrong-password");
    await expect(page.getByRole("alert")).toContainText(
      /invalid email or password/i,
    );
    await expect(page).not.toHaveURL(/\/admin\/books/);
  });

  test("admin creates and publishes a book, and visitors see it", async ({
    page,
  }) => {
    // رفع الصور يذهب إلى Cloudinary: نرد بدلًا منه بصورة وهمية (لا رفع حقيقي)
    await page.route(/\/api\/uploads/, (route) =>
      route.request().method() === "POST"
        ? route.fulfill({
            status: 201,
            json: {
              media: [
                {
                  url: "http://localhost:5174/og-image.jpg?new",
                  publicId: "book-portfolio/books/e2e-new-cover",
                  resourceType: "image",
                  width: 1200,
                  height: 1800,
                  format: "jpg",
                  bytes: 1000,
                },
              ],
            },
          })
        : route.fulfill({ status: 204 }),
    );

    await login(page);
    await expect(page).toHaveURL(/\/admin\/books$/);
    // الأدمن يرى المسودات أيضًا
    await expect(page.getByText("Secret Draft")).toBeVisible();

    await page.getByRole("link", { name: "+ New book" }).click();
    await page.getByLabel("Title", { exact: true }).fill("Ocean Guide");
    await page.getByLabel("Year").fill("2026");
    await page.getByLabel("Guides & Ebooks").check();
    await page
      .locator("section", { hasText: /^Cover/ })
      .locator('input[type="file"]')
      .setInputFiles({
        name: "cover.jpg",
        mimeType: "image/jpeg",
        buffer: Buffer.from("fake-jpeg"),
      });
    await page.getByRole("button", { name: "published", exact: true }).click();
    await page.getByRole("button", { name: "Save" }).click();

    await expect(page.getByRole("status")).toHaveText("Saved");
    // بعد النشر يظهر زر "View" الذي يفتح صفحة الكتاب في الموقع
    await expect(
      page.getByRole("link", { name: "View ↗", exact: true }),
    ).toHaveAttribute("href", "/books/ocean-guide");

    // الزائر يرى الكتاب الجديد فورًا
    await open(page, "/work");
    await expect(
      page.locator("main").getByRole("heading", { level: 1 }),
    ).toContainText("[3]");
    await open(page, "/books/ocean-guide");
    await expect(
      page.getByRole("heading", { level: 1, name: "Ocean Guide" }),
    ).toBeVisible();
  });

  test("publishing without a cover is refused", async ({ page }) => {
    await login(page);
    await page.getByRole("link", { name: "+ New book" }).click();
    await page.getByLabel("Title", { exact: true }).fill("No Cover Book");
    await page.getByLabel("Year").fill("2026");
    await page.getByRole("button", { name: "published", exact: true }).click();
    await page.getByRole("button", { name: "Save" }).click();

    await expect(page.getByRole("status")).toContainText(/cover/i);

    // لم يُحفظ شيء. نتحقق في قائمة الأدمن (فيها كل الكتب، حتى المسودات)، لا في صفحة الزوار:
    // الموقع يخفي أصلًا أي كتاب بلا غلاف، فعدد الكتب هناك لا يتغير حتى لو حُفظ
    await page.goto("/admin/books");
    await expect(page.getByText("Secret Draft")).toBeVisible(); // القائمة حُمّلت
    await expect(page.getByText("No Cover Book")).toHaveCount(0);
  });
});
