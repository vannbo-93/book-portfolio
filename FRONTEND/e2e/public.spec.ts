/** @format */
import { expect, open, test } from "./fixtures";

// ما يراه الزائر: الكتب المنشورة فقط، الفلتر، صفحة الكتاب، صفحة 404
test.describe("public site", () => {
  test("home page loads with the site content", async ({ page }) => {
    await open(page, "/");
    // ما يظهر في Google ومعاينة الروابط: القيم الحقيقية، لا مجرد "عنوان ما"
    await expect(page).toHaveTitle("USSAIN — Book Designer");
    await expect(page.locator('meta[name="description"]')).toHaveAttribute(
      "content",
      /Book designer/,
    );
    await expect(page.locator('meta[property="og:image"]')).toHaveAttribute(
      "content",
      /\/og-image\.jpg$/,
    );
    // المحتوى نفسه: كتاب منشور يظهر في الرئيسية
    await expect(
      page
        .locator("main")
        .getByRole("link", { name: /Blue Journal/ })
        .first(),
    ).toBeVisible();
    // أخطاء JavaScript والخادم يفحصها fixture الأخطاء تلقائيًا في نهاية كل اختبار
  });

  test("works page lists only published books", async ({ page }) => {
    await open(page, "/work");
    const main = page.locator("main");
    await expect(main.getByRole("heading", { level: 1 })).toContainText("[2]");
    await expect(
      main.getByRole("link", { name: /Blue Journal/ }),
    ).toBeVisible();
    await expect(
      main.getByRole("link", { name: /Math Workbook/ }),
    ).toBeVisible();
    await expect(page.getByText("Secret Draft")).toHaveCount(0);
  });

  test("category filter shows matching books and updates the URL", async ({
    page,
  }) => {
    await open(page, "/work");
    const filter = page.getByRole("navigation", { name: "Filter by category" });
    await filter.getByRole("button", { name: /Journals/ }).click();

    await expect(page).toHaveURL(/category=journals/);
    const main = page.locator("main");
    await expect(
      main.getByRole("link", { name: /Blue Journal/ }),
    ).toBeVisible();
    await expect(main.getByRole("link", { name: /Math Workbook/ })).toHaveCount(
      0,
    );

    // رابط مفلتر يمكن مشاركته: يفتح بنفس الفلتر
    await open(page, "/work?category=workbooks");
    await expect(
      page.locator("main").getByRole("link", { name: /Math Workbook/ }),
    ).toBeVisible();
    await expect(
      page.locator("main").getByRole("link", { name: /Blue Journal/ }),
    ).toHaveCount(0);
  });

  test("an unknown category in the link shows all books", async ({ page }) => {
    // رابط قديم أو معدّل يدويًا: لا قائمة فارغة ولا خطأ، بل كل الكتب و"All" مختار
    await open(page, "/work?category=nonexistent");
    const main = page.locator("main");
    await expect(main.getByRole("heading", { level: 1 })).toContainText("[2]");
    await expect(
      main.getByRole("link", { name: /Blue Journal/ }),
    ).toBeVisible();
    await expect(
      main.getByRole("link", { name: /Math Workbook/ }),
    ).toBeVisible();
  });

  test("opening a book shows its page", async ({ page }) => {
    await open(page, "/work");
    await page
      .locator("main")
      .getByRole("link", { name: /Blue Journal/ })
      .click();

    await expect(page).toHaveURL(/\/books\/blue-journal$/);
    await expect(
      page.getByRole("heading", { level: 1, name: "Blue Journal" }),
    ).toBeVisible();
    await expect(page.getByText("Calm Press")).toBeVisible();
  });

  test("a draft or unknown book shows 404, hidden from search engines", async ({
    page,
  }) => {
    // الخادم يرد بـ 200 لكل رابط (موقع React)، فـ noindex هو ما يمنع فهرسة صفحة 404
    const robots = page.locator('meta[name="robots"]');

    await open(page, "/books/secret-draft");
    await expect(page.getByText("Error 404")).toBeVisible();
    await expect(robots).toHaveAttribute("content", "noindex");
    await expect(page.getByText("Secret Draft")).toHaveCount(0); // لا شيء من المسودة

    await open(page, "/books/does-not-exist");
    await expect(page.getByText("Error 404")).toBeVisible();
    await expect(robots).toHaveAttribute("content", "noindex");

    // الصفحات العادية تبقى قابلة للفهرسة
    await open(page, "/work");
    await expect(robots).toHaveCount(0);
  });
});
