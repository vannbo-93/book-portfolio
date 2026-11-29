import { spawnSync } from "node:child_process";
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
import { Settings } from "../src/models/Settings.js";
import { Faq } from "../src/content/models.js";
import { ADMIN, createAdmin, image, adminAgent } from "./helpers.js";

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
  agent = await adminAgent();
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

// تشغيل سكربت الاستعادة الحقيقي (npm run restore) على ملف مؤقت، كما يفعل المطوّر
const runRestore = (content: unknown, ...flags: string[]) => {
  const dir = mkdtempSync(join(tmpdir(), "backup-test-"));
  try {
    const file = join(dir, "site-backup.json");
    writeFileSync(
      file,
      typeof content === "string" ? content : JSON.stringify(content),
    );
    // السكربت يستبدل كل المحتوى، فيجب أن يصل إلى قاعدة الاختبار هذه بالذات، مهما كان في process.env:
    //   - عنوانها من الاتصال الحالي (الذي فحصته الحماية في setup.ts)، لا من process.env
    //   - يعمل من المجلد المؤقت الذي لا ملف .env فيه: dotenv في السكربت لا يجد عنوان القاعدة الحقيقية
    const { host, port, name } = mongoose.connection;
    const r = spawnSync(
      process.execPath,
      [
        "--import",
        import.meta.resolve("tsx"),
        join(import.meta.dirname, "..", "src", "scripts", "restore.ts"),
        file,
        ...flags,
      ],
      {
        cwd: dir,
        env: {
          ...process.env,
          MONGODB_URI: `mongodb://${host}:${port}/${name}`,
        },
        encoding: "utf8",
      },
    );
    return { status: r.status, output: `${r.stdout}${r.stderr}` };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
};

// عدد العناصر في كل قسم: للتأكد أن الموقع بقي كما هو بالضبط
const counts = async () => ({
  books: await Book.countDocuments(),
  messages: await Message.countDocuments(),
  faqs: await Faq.countDocuments(),
});

describe("restore (npm run restore)", () => {
  it("brings back exactly what was backed up, with the right data types", async () => {
    const backup = (await agent.get("/api/admin/backup").expect(200)).body;
    const before = await Book.find().sort({ slug: 1 }).lean();
    const messageBefore = await Message.findOne().lean();

    // تغييرات بعد النسخة: يجب أن تختفي عند الاستعادة
    await Book.deleteOne({ slug: "live" });
    await Message.create({
      name: "New",
      email: "n@example.com",
      message: "After backup",
    });
    await Faq.updateMany({}, { answer: "Changed after backup" });

    const r = runRestore(backup, "--yes");
    expect(r.status).toBe(0);

    const after = await Book.find().sort({ slug: 1 }).lean();
    expect(after).toHaveLength(2);
    expect(after.map((b) => b.title)).toEqual(before.map((b) => b.title));

    // الأقسام الأخرى بمحتواها كما كان، لا عددها فقط
    const messages = await Message.find().lean();
    expect(messages).toHaveLength(1);
    expect(messages[0]).toMatchObject({
      name: "Sara",
      email: "sara@example.com",
      message: "Hello there",
      read: false,
    });
    expect(messages[0].createdAt).toBeInstanceOf(Date);
    expect(messages[0].createdAt).toEqual(messageBefore!.createdAt);
    const faqs = await Faq.find().lean();
    expect(faqs.map((f) => [f.question, f.answer])).toEqual([
      ["How long?", "Two weeks."],
    ]);
    expect(await Settings.countDocuments()).toBe(1);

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

  it("refuses a file that is not a site backup, and changes nothing", async () => {
    const before = await counts();
    for (const content of [
      "not json at all",
      { hello: "world" },
      { version: 2, data: { books: [] } }, // إصدار آخر من الملف
    ]) {
      const r = runRestore(content, "--yes");
      expect(r.status).not.toBe(0);
    }
    expect(runRestore({ hello: "world" }, "--yes").output).toContain(
      "This file is not a site backup",
    );
    expect(await counts()).toEqual(before);
  });

  it("only shows what would happen without --yes", async () => {
    const backup = (await agent.get("/api/admin/backup").expect(200)).body;
    await Book.deleteOne({ slug: "live" });
    const before = await counts();

    const r = runRestore(backup);
    expect(r.status).toBe(0);
    expect(r.output).toContain("books: 2");
    expect(r.output).toContain("Nothing changed");
    expect(await counts()).toEqual(before);
  });

  it("leaves a section that is missing from the file as it is", async () => {
    // نسخة قديمة أُخذت قبل إضافة قسم جديد للموقع: القسم غير موجود في الملف أصلًا
    const backup = (await agent.get("/api/admin/backup").expect(200)).body;
    delete backup.data.faqs;
    // قسم موجود لكنه فارغ: بيانات حقيقية، فيُفرَّغ
    backup.data.messages = [];
    await Faq.create({ question: "Added later?", answer: "Yes." });

    const r = runRestore(backup, "--yes");
    expect(r.status).toBe(0);
    expect(r.output).toContain("faqs: not in this backup, left as is");
    expect(await Faq.countDocuments()).toBe(2);
    expect(await Message.countDocuments()).toBe(0);
    expect(await Book.countDocuments()).toBe(2);
  });
});
