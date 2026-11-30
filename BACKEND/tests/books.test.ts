import { beforeEach, describe, expect, it, vi } from "vitest";
import request from "supertest";
import type TestAgent from "supertest/lib/agent.js";
import app from "../src/app.js";
import { Book } from "../src/models/Book.js";
import { deleteMediaMany } from "../src/services/media.js";
import { createAdmin, image, adminAgent } from "./helpers.js";

// لا اتصال حقيقي بـ Cloudinary: نتأكد فقط أي الملفات طُلب حذفها
vi.mock("../src/services/media.js", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../src/services/media.js")>()),
  deleteMediaMany: vi.fn(async () => {}),
}));

let agent: TestAgent;

beforeEach(async () => {
  vi.mocked(deleteMediaMany).mockClear();
  await createAdmin();
  agent = await adminAgent();
});

const newBook = (extra: Record<string, unknown> = {}) =>
  agent
    .post("/api/admin/books")
    .send({ title: "The Silent Sea", year: 2024, ...extra });

describe("admin books", () => {
  it("requires login", async () => {
    await request(app).get("/api/admin/books").expect(401);
    await request(app)
      .post("/api/admin/books")
      .send({ title: "x", year: 2024 })
      .expect(401);
  });

  it("creates a draft with defaults and a slug from the title", async () => {
    const res = await newBook().expect(201);
    expect(res.body.book).toMatchObject({
      slug: "the-silent-sea",
      status: "draft",
      format: "standard",
      order: 0,
      description: [],
    });
    const second = await newBook({ title: "Second Book" }).expect(201);
    expect(second.body.book.order).toBe(1);
  });

  it("splits a description into paragraphs and removes duplicate categories", async () => {
    const res = await newBook({
      description: "First.\n\nSecond.\n\n  ",
      categories: ["Journals", "journals"],
    }).expect(201);
    expect(res.body.book.description).toEqual(["First.", "Second."]);
    expect(res.body.book.categories).toEqual(["journals"]);
  });

  it("validates the data", async () => {
    await newBook({ year: 1800 }).expect(400);
    await newBook({ format: "huge" }).expect(400);
    await newBook({ slug: "Bad Slug!" }).expect(400);
    await newBook({ title: "كتاب" }).expect(400); // لا يمكن بناء slug من العنوان
    // صورة من خارج مجلد الموقع مرفوضة
    await newBook({
      cover: { ...image("c"), publicId: "someone-else/c" },
    }).expect(400);
  });

  it("refuses to publish a book without a cover", async () => {
    const res = await newBook({ status: "published" }).expect(400);
    expect(res.body.message).toContain("cover");
    // الرفض قبل الحفظ: لا كتاب محفوظ (ولا مسودة بدلًا منه)
    expect(await Book.countDocuments()).toBe(0);
  });

  it("refuses to publish an existing draft that has no cover", async () => {
    const { body } = await newBook().expect(201); // مسودة بلا غلاف: مسموح
    const res = await agent
      .patch(`/api/admin/books/${body.book._id}`)
      .send({ status: "published" })
      .expect(400);
    expect(res.body.message).toContain("cover");
    // بقي مسودة في القاعدة
    expect((await Book.findById(body.book._id).lean())!.status).toBe("draft");
  });

  it("rejects a duplicate slug with 409", async () => {
    await newBook().expect(201);
    await newBook().expect(409);
  });

  it("deletes removed images from storage after an update", async () => {
    const { body } = await newBook({
      cover: image("cover"),
      spreads: [image("s1"), image("s2")],
    }).expect(201);
    await agent
      .patch(`/api/admin/books/${body.book._id}`)
      .send({ spreads: [image("s2")] })
      .expect(200);
    expect(deleteMediaMany).toHaveBeenCalledWith(["book-portfolio/s1"]);
  });

  it("moves to the trash, restores, and deletes forever", async () => {
    const { body } = await newBook({ cover: image("cover") }).expect(201);
    const id = body.book._id;

    // الحذف النهائي ممنوع قبل النقل إلى السلة
    await agent.delete(`/api/admin/books/${id}/permanent`).expect(404);

    await agent.delete(`/api/admin/books/${id}`).expect(200);
    expect((await agent.get("/api/admin/books")).body.books).toHaveLength(0);
    expect((await agent.get("/api/admin/books/trash")).body.books).toHaveLength(
      1,
    );
    await agent
      .patch(`/api/admin/books/${id}`)
      .send({ title: "x" })
      .expect(400);

    await agent.post(`/api/admin/books/${id}/restore`).expect(200);
    expect((await agent.get("/api/admin/books")).body.books).toHaveLength(1);

    await agent.delete(`/api/admin/books/${id}`).expect(200);
    await agent.delete(`/api/admin/books/${id}/permanent`).expect(204);
    expect(await Book.countDocuments()).toBe(0);
    expect(deleteMediaMany).toHaveBeenCalledWith(["book-portfolio/cover"]);
  });

  it("reorders books", async () => {
    const a = (await newBook({ title: "A" })).body.book._id;
    const b = (await newBook({ title: "B" })).body.book._id;
    await agent
      .put("/api/admin/books/order")
      .send({ ids: [b, a] })
      .expect(200);
    const titles = (await agent.get("/api/admin/books")).body.books.map(
      (x: { title: string }) => x.title,
    );
    expect(titles).toEqual(["B", "A"]);

    await agent
      .put("/api/admin/books/order")
      .send({ ids: [a, a] })
      .expect(400);
    await agent
      .put("/api/admin/books/order")
      .send({ ids: [a, "0".repeat(24)] })
      .expect(400);
  });
});

describe("public books", () => {
  it("shows only published books that are not in the trash", async () => {
    const pub = (
      await newBook({ title: "Public", cover: image("p"), status: "published" })
    ).body.book;
    await newBook({ title: "Draft" });
    const trashed = (
      await newBook({
        title: "Trashed",
        cover: image("t"),
        status: "published",
      })
    ).body.book;
    await agent.delete(`/api/admin/books/${trashed._id}`).expect(200);

    const list = await request(app).get("/api/books").expect(200);
    expect(list.body.books.map((b: { title: string }) => b.title)).toEqual([
      "Public",
    ]);
    expect(list.body.books[0].status).toBeUndefined();

    await request(app).get(`/api/books/${pub.slug}`).expect(200);
    await request(app).get("/api/books/draft").expect(404);
    await request(app).get(`/api/books/${trashed.slug}`).expect(404);
  });
});
