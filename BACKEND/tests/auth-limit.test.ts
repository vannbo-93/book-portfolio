import { beforeEach, describe, expect, it } from "vitest";
import request from "supertest";
import app from "../src/app.js";
import { ADMIN, createAdmin } from "./helpers.js";

// حد محاولات الدخول: الحماية الوحيدة من تخمين كلمة السر.
// في ملف مستقل لأن العدّاد يستمر طوال الملف: هنا يبدأ من الصفر ولا يؤثر على اختبارات الدخول الأخرى
describe("login rate limit", () => {
  beforeEach(createAdmin);

  it("blocks the 11th attempt in 15 minutes, even with the right password", async () => {
    for (let i = 1; i <= 10; i++) {
      await request(app)
        .post("/api/auth/login")
        .send({ ...ADMIN, password: `guess-${i}` })
        .expect(401);
    }

    const res = await request(app)
      .post("/api/auth/login")
      .send(ADMIN)
      .expect(429);
    expect(res.body.message).toBe(
      "Too many login attempts, try again in 15 minutes",
    );
    // لا جلسة: الكلمة الصحيحة لا تفتح الباب أثناء الحظر
    expect(res.headers["set-cookie"]).toBeUndefined();
  });
});
