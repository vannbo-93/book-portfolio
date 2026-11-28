import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { beforeEach, describe, expect, it } from "vitest";
import request from "supertest";
import type TestAgent from "supertest/lib/agent.js";
import mongoose from "mongoose";
import app from "../src/app.js";
import { Book } from "../src/models/Book.js";
import { Message } from "../src/models/Message.js";
import { Faq } from "../src/content/models.js";
import { ADMIN, createAdmin, image, loggedInAgent } from "./helpers.js";

let agent: TestAgent;

// محتوى معروف: كتاب منشور، كتاب في السلة، رسالة، سؤال شائع، والإعدادات
const seedContent = async () => {
  await Book.create([
    {
      slug: "live",
      title: "Live Book",
      year: 2025,
      cover: image("live"),
      status: "published",
    },
    {
      slug: "trashed",
      title: "Trashed Book",
      year: 2024,
      cover: image("trashed"),
      status: "published",
      deletedAt: new Date("2026-11-01T10:00:00Z"),
    },
  ]);
  await Message.create({
    name: "Sara",
    email: "sara@example.com",
    message: "Hello there",
  });
  await Faq.create({ question: "How long?", answer: "Two weeks." });
  await request(app).get("/api/settings").expect(200); // ينشئ الإعدادات الافتراضية
};

beforeEach(async () => {
  await createAdmin();
  agent = await loggedInAgent();
  await seedContent();
});

describe("backup download", () => {
  it("requires login", async () => {
    await request(app).get("/api/admin/backup").expect(401);
    await request(app).get("/api/admin/backup/status").expect(401);
    await request(app).post("/api/admin/backup/email").expect(401);
  });

  it("downloads every collection as a dated JSON file", async () => {
    const res = await agent.get("/api/admin/backup").expect(200);
    const date = new Date().toISOString().slice(0, 10);
    expect(res.headers["content-disposition"]).toBe(
      `attachment; filename="site-backup-${date}.json"`,
    );
    expect(res.body.version).toBe(1);
    const { data } = res.body;
    expect(data.books).toHaveLength(2);
    expect(data.messages).toHaveLength(1);
    expect(data.faqs).toHaveLength(1);
    expect(data.settings).toHaveLength(1);
    expect(Object.keys(data)).toEqual(
      expect.arrayContaining(["testimonials", "services", "covers"]),
    );
  });

  it("never contains the admin account or its password hash", async () => {
    const res = await agent.get("/api/admin/backup").expect(200);
    const text = JSON.stringify(res.body);
    expect(res.body.data.admins).toBeUndefined();
    expect(text).not.toContain("passwordHash");
    expect(text).not.toContain(ADMIN.email);
    expect(text).not.toMatch(/\$2[aby]\$/); // بصمة bcrypt
  });
});

describe("backup by email", () => {
  it("is off when email is not set up on the server", async () => {
    const status = await agent.get("/api/admin/backup/status").expect(200);
    expect(status.body).toMatchObject({ enabled: false, lastAt: null });

    const res = await agent.post("/api/admin/backup/email").expect(500);
    expect(res.body.message).toContain("Email is not set up");
  });
});

describe("restore (npm run restore)", () => {
  it("brings back exactly what was backed up, with the right data types", async () => {
    const backup = (await agent.get("/api/admin/backup").expect(200)).body;
    const before = await Book.find().sort({ slug: 1 }).lean();

    // تغييرات بعد النسخة: يجب أن تختفي عند الاستعادة
    await Book.deleteOne({ slug: "live" });
    await Message.create({
      name: "New",
      email: "n@example.com",
      message: "After backup",
    });

    const dir = mkdtempSync(join(tmpdir(), "backup-test-"));
    try {
      const file = join(dir, "site-backup.json");
      writeFileSync(file, JSON.stringify(backup));
      execFileSync(
        process.execPath,
        ["--import", "tsx", "src/scripts/restore.ts", file, "--yes"],
        {
          cwd: join(import.meta.dirname, ".."),
          env: process.env,
          stdio: "pipe",
        },
      );
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }

    const after = await Book.find().sort({ slug: 1 }).lean();
    expect(after).toHaveLength(2);
    expect(after.map((b) => b.title)).toEqual(before.map((b) => b.title));
    expect(await Message.countDocuments()).toBe(1);

    // الأنواع كما كانت: المعرّف ObjectId، والتواريخ Date (لا نصوص)
    const trashed = after.find((b) => b.slug === "trashed")!;
    expect(trashed._id).toBeInstanceOf(mongoose.Types.ObjectId);
    expect(trashed.createdAt).toBeInstanceOf(Date);
    expect(trashed.deletedAt).toBeInstanceOf(Date);
    expect(trashed.deletedAt).toEqual(new Date("2026-11-01T10:00:00Z"));

    // الموقع يعمل بعد الاستعادة: كتاب السلة مخفي، والآخر ظاهر، والأدمن لم يتأثر
    const list = await request(app).get("/api/books").expect(200);
    expect(list.body.books.map((b: { slug: string }) => b.slug)).toEqual([
      "live",
    ]);
    const trash = await agent.get("/api/admin/books/trash").expect(200);
    expect(trash.body.books.map((b: { slug: string }) => b.slug)).toEqual([
      "trashed",
    ]);
  });
});
