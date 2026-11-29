import { beforeEach, describe, expect, it } from "vitest";
import request from "supertest";
import jwt from "jsonwebtoken";
import app from "../src/app.js";
import { env } from "../src/config/env.js";
import { Admin } from "../src/models/Admin.js";
import { ADMIN, adminAgent, createAdmin, loggedInAgent } from "./helpers.js";

// ملاحظة: حد الدخول 10 محاولات لكل 15 دقيقة لكل ملف، وهذا الملف يستعمل 10 بالضبط.
// اختبار جديد يحتاج جلسة: adminAgent (بلا دخول)، لا loggedInAgent. الحد نفسه في auth-limit.test.ts
describe("auth", () => {
  beforeEach(createAdmin);

  it("logs in with the right password and sets a safe session cookie", async () => {
    const res = await request(app)
      .post("/api/auth/login")
      .send(ADMIN)
      .expect(200);
    // الرد: المعرّف والبريد فقط (لا بصمة كلمة السر ولا أي حقل آخر)
    expect(res.body.admin).toEqual({
      id: expect.any(String),
      email: ADMIN.email,
    });
    const cookie = String(res.headers["set-cookie"]);
    expect(cookie).toContain("admin_token=");
    expect(cookie).toContain("HttpOnly");
    expect(cookie).toContain("SameSite=Lax");
    expect(cookie).toContain("Path=/");
  });

  it("accepts the email in any letter case", async () => {
    await request(app)
      .post("/api/auth/login")
      .send({ ...ADMIN, email: "ADMIN@Example.com" })
      .expect(200);
  });

  it("rejects a wrong password or unknown email with the same message", async () => {
    const a = await request(app)
      .post("/api/auth/login")
      .send({ ...ADMIN, password: "wrong" })
      .expect(401);
    const b = await request(app)
      .post("/api/auth/login")
      .send({ ...ADMIN, email: "x@example.com" })
      .expect(401);
    expect(a.body.message).toBe(b.body.message);
  });

  it("rejects invalid login data with 400", async () => {
    const res = await request(app)
      .post("/api/auth/login")
      .send({ email: "not-an-email" })
      .expect(400);
    expect(res.body.message).toBe("Invalid data");
  });

  it("protects /me without a valid session", async () => {
    await request(app).get("/api/auth/me").expect(401);
    await request(app)
      .get("/api/auth/me")
      .set("Cookie", "admin_token=forged")
      .expect(401);
  });

  it("rejects well-formed tokens the server did not sign, or that expired", async () => {
    const admin = await Admin.findOne({ email: ADMIN.email }).orFail();
    const payload = { sub: admin.id, email: admin.email, v: 0 };
    const b64 = (o: object) =>
      Buffer.from(JSON.stringify(o)).toString("base64url");
    const meWith = (token: string) =>
      request(app).get("/api/auth/me").set("Cookie", `admin_token=${token}`);

    // للمقارنة: نفس البيانات موقّعة بمفتاح الخادم تعمل. أي فرق في الرفض سببه التوقيع أو المدة فقط
    await meWith(jwt.sign(payload, env.JWT_SECRET)).expect(200);

    const forged = [
      // موقّع بمفتاح آخر (المهاجم لا يعرف مفتاح الخادم)
      jwt.sign(payload, "another-secret-that-is-also-32-chars-long"),
      // بلا توقيع أصلًا (alg: none)
      `${b64({ alg: "none", typ: "JWT" })}.${b64(payload)}.`,
      // موقّع بمفتاح الخادم لكن انتهت مدته
      jwt.sign(
        { ...payload, exp: Math.floor(Date.now() / 1000) - 60 },
        env.JWT_SECRET,
      ),
    ];
    for (const token of forged) await meWith(token).expect(401);
  });

  it("ends the session of a deleted admin", async () => {
    const agent = await adminAgent();
    await agent.get("/api/auth/me").expect(200);
    await Admin.deleteMany({});
    await agent.get("/api/auth/me").expect(401);
  });

  it("returns the admin on /me and logs out", async () => {
    const agent = await loggedInAgent();
    const me = await agent.get("/api/auth/me").expect(200);
    expect(me.body.admin.email).toBe(ADMIN.email);
    await agent.post("/api/auth/logout").expect(200);
    await agent.get("/api/auth/me").expect(401);
  });

  it("changing the password signs out other devices but keeps this one", async () => {
    const thisDevice = await loggedInAgent();
    const otherDevice = await adminAgent();
    const newPassword = "a-brand-new-password";

    await thisDevice
      .patch("/api/auth/password")
      .send({ currentPassword: "wrong", newPassword })
      .expect(401);
    await thisDevice
      .patch("/api/auth/password")
      .send({ currentPassword: ADMIN.password, newPassword: "short" })
      .expect(400);
    await thisDevice
      .patch("/api/auth/password")
      .send({ currentPassword: ADMIN.password, newPassword })
      .expect(200);

    await thisDevice.get("/api/auth/me").expect(200);
    await otherDevice.get("/api/auth/me").expect(401);
    // كلمة السر القديمة لم تعد تعمل، والجديدة تعمل
    await request(app).post("/api/auth/login").send(ADMIN).expect(401);
    await request(app)
      .post("/api/auth/login")
      .send({ ...ADMIN, password: newPassword })
      .expect(200);
  });
});
