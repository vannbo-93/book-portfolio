import { beforeEach, describe, expect, it, vi } from "vitest";
import request from "supertest";
import app from "../src/app.js";
import { Message } from "../src/models/Message.js";

// هذا الملف: البريد "مضبوط" على الخادم بقيم وهمية، فيُرسل إشعار مع كل رسالة.
// vi.hoisted يعمل قبل تحميل الخادم، فيقرأ env.ts هذه القيم
vi.hoisted(() => {
  Object.assign(process.env, {
    SMTP_HOST: "smtp.example.com",
    SMTP_USER: "site@example.com",
    SMTP_PASS: "fake-password",
    NOTIFY_EMAIL: "designer@example.com",
  });
});

// لا بريد حقيقي: nodemailer الحقيقي يبني الرسالة كاملة (الترويسات والنص) لكن في الذاكرة فقط،
// فنفحص البريد الخام كما كان سيصل، لا ما مُرِّر إلى sendMail فقط
const outbox = vi.hoisted(() => ({ raw: [] as string[], fail: false }));
vi.mock("nodemailer", async (importOriginal) => {
  const real = (await importOriginal<typeof import("nodemailer")>()).default;
  const memory = real.createTransport({ streamTransport: true, buffer: true });
  return {
    default: {
      ...real,
      createTransport: () => ({
        sendMail: async (mail: Parameters<typeof memory.sendMail>[0]) => {
          if (outbox.fail) throw new Error("SMTP connection refused");
          const info = await memory.sendMail(mail);
          outbox.raw.push(info.message.toString());
          return info;
        },
      }),
    },
  };
});

const valid = {
  name: "Sara",
  email: "sara@example.com",
  topic: "Cover",
  message: "Hello, I need a cover.",
};

// البريد الخام: الترويسات (الأسطر المطوية تُضم إلى ما قبلها، والعناوين المرمّزة =?UTF-8?Q?…?= تُفك) ثم النص
const parse = (raw: string) => {
  const [head, ...rest] = raw.split("\r\n\r\n");
  const decode = (s: string) =>
    s
      .replace(/\?=\s+=\?UTF-8\?Q\?/g, "")
      .replace(/=\?UTF-8\?Q\?(.*?)\?=/g, (_, q: string) =>
        Buffer.from(
          q
            .replace(/_/g, " ")
            .replace(/=([0-9A-F]{2})/g, (_m, h: string) =>
              String.fromCharCode(parseInt(h, 16)),
            ),
          "latin1",
        ).toString("utf8"),
      );
  const headers = head
    .replace(/\r\n[ \t]+/g, " ")
    .split("\r\n")
    .map(decode);
  return { headers, body: rest.join("\r\n\r\n") };
};

const sentEmail = async () => {
  await vi.waitFor(() => expect(outbox.raw).toHaveLength(1));
  return parse(outbox.raw[0]);
};

beforeEach(() => {
  outbox.raw = [];
  outbox.fail = false;
});

describe("new message email to the designer", () => {
  it("emails the designer, with Reply going straight to the visitor", async () => {
    await request(app)
      .post("/api/contact")
      .send({ ...valid, format: "Ebook", timeline: "Within a month" })
      .expect(201);

    const { headers, body } = await sentEmail();
    expect(headers).toContain("To: designer@example.com");
    expect(headers).toContain("Reply-To: Sara <sara@example.com>");
    expect(headers).toContain("Subject: New message: Cover — Sara");
    expect(body).toContain("Hello, I need a cover.");
    expect(body).toContain("Format: Ebook");
    expect(body).toContain("Timeline: Within a month");
    // ما لم يختره الزائر لا يظهر
    expect(body).not.toContain("Length:");
  });

  it("keeps the message even when the email fails", async () => {
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});
    outbox.fail = true;
    await request(app).post("/api/contact").send(valid).expect(201);
    expect(await Message.countDocuments()).toBe(1);
    await vi.waitFor(() => expect(consoleError).toHaveBeenCalled());
    consoleError.mockRestore();
  });

  it("does not let a visitor's name add recipients or headers", async () => {
    await request(app)
      .post("/api/contact")
      .send({
        ...valid,
        name: 'Sara" <evil@example.net>, "X\r\nBcc: evil@example.net',
      })
      .expect(201);

    const { headers } = await sentEmail();
    // لا ترويسة Bcc أُضيفت (السطر الجديد صار مسافة)
    expect(headers.some((h) => /^bcc:/i.test(h))).toBe(false);
    // الاسم كله داخل علامتي تنصيص (اسم للعرض فقط)، والرد يذهب إلى عنوان واحد: بريد الزائر
    const replyTo = headers.find((h) => h.startsWith("Reply-To:"))!;
    expect(replyTo).toMatch(/^Reply-To: "[^"]*" <sara@example\.com>$/);
    expect(headers).toContain("To: designer@example.com");
  });
});
