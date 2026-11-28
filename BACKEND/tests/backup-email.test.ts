import { beforeEach, describe, expect, it, vi } from "vitest";
import type TestAgent from "supertest/lib/agent.js";
import { SystemState } from "../src/models/SystemState.js";
import { Book } from "../src/models/Book.js";
import { transporter } from "../src/services/mail.js";
import { createAdmin, image, loggedInAgent } from "./helpers.js";

// هذا الملف: البريد "مضبوط" على الخادم، بعنوان وهمي، والنسخة كل 30 يومًا.
// vi.hoisted يعمل قبل تحميل الخادم، فيقرأ env.ts هذه القيم بدل القيم الافتراضية للاختبارات
vi.hoisted(() => {
  process.env.BACKUP_EMAIL = "owner@example.com";
  process.env.BACKUP_EVERY_DAYS = "30";
  process.env.SMTP_USER = "site@example.com";
});

// لا بريد حقيقي: sendMail وهمي نفحص ما أُرسل به
vi.mock("../src/services/mail.js", () => ({
  transporter: { sendMail: vi.fn() },
  notifyNewMessage: vi.fn(),
}));
const sendMail = vi.mocked(transporter!.sendMail);

let agent: TestAgent;

beforeEach(async () => {
  sendMail.mockReset();
  await createAdmin();
  agent = await loggedInAgent();
  await Book.create({
    slug: "live",
    title: "Live Book",
    year: 2025,
    cover: image("live"),
    status: "published",
  });
});

describe("backup by email (email set up)", () => {
  it("is on, with no backup sent yet", async () => {
    const res = await agent.get("/api/admin/backup/status").expect(200);
    expect(res.body).toMatchObject({
      enabled: true,
      everyDays: 30,
      to: "owner@example.com",
      lastAt: null,
      nextAt: null,
      lastError: "",
    });
  });

  it("emails the backup file and remembers when, for the next one in 30 days", async () => {
    const res = await agent.post("/api/admin/backup/email").expect(200);

    expect(sendMail).toHaveBeenCalledOnce();
    const mail = sendMail.mock.calls[0][0] as {
      to: string;
      subject: string;
      attachments: { filename: string; content: string }[];
    };
    expect(mail.to).toBe("owner@example.com");
    expect(mail.subject).toMatch(/^Website backup — \d{4}-\d{2}-\d{2}$/);
    expect(mail.attachments).toHaveLength(1);
    expect(mail.attachments[0].filename).toMatch(/^site-backup-.*\.json$/);
    const attached = JSON.parse(mail.attachments[0].content);
    expect(attached.data.books[0].title).toBe("Live Book");

    // الحالة بعد الإرسال: التاريخ محفوظ، والنسخة التالية بعد 30 يومًا بالضبط
    const lastAt = new Date(res.body.lastAt).getTime();
    expect(Date.now() - lastAt).toBeLessThan(60_000);
    expect(new Date(res.body.nextAt).getTime() - lastAt).toBe(30 * 86_400_000);
    expect(res.body.lastError).toBe("");
  });

  it("records the error when sending fails, and keeps the last successful date", async () => {
    await agent.post("/api/admin/backup/email").expect(200);
    const firstAt = (await SystemState.findById("autoBackup").lean())!.at;

    sendMail.mockRejectedValueOnce(new Error("SMTP connection refused"));
    const res = await agent.post("/api/admin/backup/email").expect(500);
    expect(res.body.message).toContain("SMTP connection refused");

    const status = await agent.get("/api/admin/backup/status").expect(200);
    expect(status.body.lastError).toBe("SMTP connection refused");
    expect(new Date(status.body.lastAt)).toEqual(firstAt);
  });
});
