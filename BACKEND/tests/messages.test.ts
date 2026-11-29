import { beforeEach, describe, expect, it } from "vitest";
import request from "supertest";
import mongoose from "mongoose";
import app from "../src/app.js";
import { Message } from "../src/models/Message.js";
import { createAdmin, adminAgent } from "./helpers.js";

// ملاحظة: حد الرسائل 5 رسائل ناجحة في الساعة لكل ملف، وهذا الملف يرسل 4 (المرفوضة لا تُحسب).
// الحد نفسه في messages-limit.test.ts، والإشعار بالبريد في messages-email.test.ts
const valid = {
  name: "Sara",
  email: "sara@example.com",
  topic: "Cover",
  message: "Hello, I need a cover.",
};

describe("contact form", () => {
  it("saves a valid message", async () => {
    await request(app).post("/api/contact").send(valid).expect(201);
    const saved = await Message.find().lean();
    expect(saved).toHaveLength(1);
    expect(saved[0]).toMatchObject({ name: "Sara", read: false });
  });

  it("rejects invalid data with field details", async () => {
    const res = await request(app)
      .post("/api/contact")
      .send({ ...valid, email: "bad", message: "hi" })
      .expect(400);
    const fields = res.body.details.map((d: { field: string }) => d.field);
    expect(fields).toEqual(expect.arrayContaining(["email", "message"]));
    expect(await Message.countDocuments()).toBe(0);
  });

  it("pretends success but saves nothing when the honeypot is filled", async () => {
    await request(app)
      .post("/api/contact")
      .send({ ...valid, website: "http://spam" })
      .expect(201);
    expect(await Message.countDocuments()).toBe(0);
  });

  it("cleans the data and ignores fields a visitor must not set", async () => {
    const fakeId = new mongoose.Types.ObjectId();
    await request(app)
      .post("/api/contact")
      .send({
        ...valid,
        name: "  Sara  ",
        // بأحرف كبيرة: يُحفظ صغيرًا. (المسافات حول البريد يزيلها المتصفح نفسه في حقل type="email")
        email: "Sara@Example.COM",
        // حقول يحددها الخادم فقط: لا تصل رسالة "مقروءة" مسبقًا، ولا بمعرّف أو تاريخ يختاره الزائر
        read: true,
        _id: fakeId.toString(),
        createdAt: "2000-01-01T00:00:00Z",
      })
      .expect(201);

    const [saved] = await Message.find().lean();
    expect(saved).toMatchObject({
      name: "Sara",
      email: "sara@example.com",
      read: false,
    });
    expect(saved._id.equals(fakeId)).toBe(false);
    expect(Date.now() - saved.createdAt.getTime()).toBeLessThan(60_000);
  });

  it("accepts a message of exactly 5000 characters and rejects 5001", async () => {
    await request(app)
      .post("/api/contact")
      .send({ ...valid, message: "a".repeat(5001) })
      .expect(400);
    await request(app)
      .post("/api/contact")
      .send({ ...valid, message: "a".repeat(5000) })
      .expect(201);
    expect(await Message.countDocuments()).toBe(1);
  });
});

describe("admin messages", () => {
  beforeEach(createAdmin);

  it("requires login", async () => {
    await request(app).get("/api/admin/messages").expect(401);
  });

  it("lists, marks as read and deletes messages", async () => {
    const msg = await Message.create(valid);
    const agent = await adminAgent();

    const list = await agent.get("/api/admin/messages").expect(200);
    expect(list.body.unread).toBe(1);
    expect(list.body.messages).toHaveLength(1);

    await agent
      .patch(`/api/admin/messages/${msg.id}`)
      .send({ read: true })
      .expect(200);
    const unread = await agent
      .get("/api/admin/messages?status=unread")
      .expect(200);
    expect(unread.body).toMatchObject({ messages: [], unread: 0 });

    await agent.delete(`/api/admin/messages/${msg.id}`).expect(204);
    await agent.delete(`/api/admin/messages/${msg.id}`).expect(404);
    await agent.delete("/api/admin/messages/not-an-id").expect(400);
  });

  it("lists the newest first, and filters unread ones", async () => {
    // تواريخ ثابتة مختلفة (insertMany مباشرة: Mongoose لا يكتب فوقها)
    await Message.collection.insertMany([
      { ...valid, name: "Old", read: true, createdAt: new Date("2026-01-01") },
      { ...valid, name: "New", read: false, createdAt: new Date("2026-03-01") },
      { ...valid, name: "Mid", read: false, createdAt: new Date("2026-02-01") },
    ]);
    const agent = await adminAgent();

    const all = await agent.get("/api/admin/messages").expect(200);
    expect(all.body.messages.map((m: { name: string }) => m.name)).toEqual([
      "New",
      "Mid",
      "Old",
    ]);
    const unread = await agent
      .get("/api/admin/messages?status=unread")
      .expect(200);
    expect(unread.body.messages.map((m: { name: string }) => m.name)).toEqual([
      "New",
      "Mid",
    ]);
    expect(unread.body.unread).toBe(2);
  });

  it("rejects malformed admin requests", async () => {
    const msg = await Message.create(valid);
    const agent = await adminAgent();
    const missing = new mongoose.Types.ObjectId();

    await agent
      .patch(`/api/admin/messages/${msg.id}`)
      .send({ read: "yes" })
      .expect(400);
    await agent
      .patch(`/api/admin/messages/${missing}`)
      .send({ read: true })
      .expect(404);
    await agent.get("/api/admin/messages?status=spam").expect(400);
    // لم يتغير شيء
    expect((await Message.findById(msg.id).lean())!.read).toBe(false);
  });
});
