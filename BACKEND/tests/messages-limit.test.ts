import { describe, expect, it } from "vitest";
import request from "supertest";
import app from "../src/app.js";
import { Message } from "../src/models/Message.js";

// حد الرسائل: 5 رسائل ناجحة في الساعة لكل عنوان IP، والمحاولات المرفوضة لا تُحسب.
// في ملف مستقل لأن العدّاد يستمر طوال الملف: هنا يبدأ من الصفر بالتأكيد
const valid = {
  name: "Sara",
  email: "sara@example.com",
  topic: "Cover",
  message: "Hello, I need a cover.",
};
const send = (body: object) => request(app).post("/api/contact").send(body);

describe("contact rate limit", () => {
  it("lets a visitor who mistyped still send 5 messages, then blocks the 6th", async () => {
    // زائر حقيقي أخطأ ثلاث مرات (بريد خاطئ، رسالة قصيرة): لا يُعاقب على ذلك
    await send({ ...valid, email: "sara@" }).expect(400);
    await send({ ...valid, email: "sara@example" }).expect(400);
    await send({ ...valid, message: "hi" }).expect(400);

    for (let i = 1; i <= 5; i++)
      await send({ ...valid, message: `Message number ${i}` }).expect(201);
    expect(await Message.countDocuments()).toBe(5);

    const res = await send({ ...valid, message: "Message number 6" }).expect(
      429,
    );
    expect(res.body.message).toBe(
      "Too many messages, please try again later or email directly",
    );
    expect(await Message.countDocuments()).toBe(5);
  });
});
