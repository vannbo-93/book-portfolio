import { beforeEach, describe, expect, it } from "vitest";
import request from "supertest";
import app from "../src/app.js";
import { ADMIN, createAdmin, loggedInAgent } from "./helpers.js";

// ملاحظة: حد الدخول 10 محاولات لكل 15 دقيقة، وهذا الملف يبقى تحته
describe("auth", () => {
  beforeEach(createAdmin);

  it("logs in with the right password and sets an httpOnly cookie", async () => {
    const res = await request(app)
      .post("/api/auth/login")
      .send(ADMIN)
      .expect(200);
    expect(res.body.admin.email).toBe(ADMIN.email);
    const cookie = String(res.headers["set-cookie"]);
    expect(cookie).toContain("admin_token=");
    expect(cookie).toContain("HttpOnly");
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

  it("returns the admin on /me and logs out", async () => {
    const agent = await loggedInAgent();
    const me = await agent.get("/api/auth/me").expect(200);
    expect(me.body.admin.email).toBe(ADMIN.email);
    await agent.post("/api/auth/logout").expect(200);
    await agent.get("/api/auth/me").expect(401);
  });

  it("changing the password signs out other devices but keeps this one", async () => {
    const thisDevice = await loggedInAgent();
    const otherDevice = await loggedInAgent();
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
    await request(app)
      .post("/api/auth/login")
      .send({ ...ADMIN, password: newPassword })
      .expect(200);
  });
});
