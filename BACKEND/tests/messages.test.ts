import { beforeEach, describe, expect, it } from "vitest";
import request from "supertest";
import app from "../src/app.js";
import { Message } from "../src/models/Message.js";
import { createAdmin, loggedInAgent } from "./helpers.js";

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

  it("blocks a visitor after 5 messages in an hour", async () => {
    // الحد 5 رسائل ناجحة: الرسالة السادسة على الأكثر تُرفض بـ 429
    const statuses: number[] = [];
    for (let i = 0; i < 6; i++)
      statuses.push(
        (await request(app).post("/api/contact").send(valid)).status,
      );
    expect(statuses.at(-1)).toBe(429);
  });
});

describe("admin messages", () => {
  beforeEach(createAdmin);

  it("requires login", async () => {
    await request(app).get("/api/admin/messages").expect(401);
  });

  it("lists, marks as read and deletes messages", async () => {
    const msg = await Message.create(valid);
    const agent = await loggedInAgent();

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
});
