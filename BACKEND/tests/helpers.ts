import request from "supertest";
import app from "../src/app.js";
import { Admin, hashPassword } from "../src/models/Admin.js";
import { COOKIE_NAME, signToken } from "../src/middleware/auth.js";

export const ADMIN = {
  email: "admin@example.com",
  password: "correct-horse-battery",
};

export const createAdmin = async () =>
  Admin.create({
    email: ADMIN.email,
    passwordHash: await hashPassword(ADMIN.password),
  });

// عميل يحتفظ بكوكي الجلسة بعد تسجيل الدخول عبر /api/auth/login الحقيقي.
// لاختبارات الدخول نفسه فقط (auth.test.ts): حد الدخول 10 محاولات كل 15 دقيقة لكل ملف
export const loggedInAgent = async () => {
  const agent = request.agent(app);
  await agent.post("/api/auth/login").send(ADMIN).expect(200);
  return agent;
};

// عميل بجلسة أدمن صالحة دون المرور بصفحة الدخول: نفس الكوكي الذي يضعه الخادم بعد الدخول،
// موقّعًا بنفس المفتاح. لكل الاختبارات التي ليست عن الدخول، فلا تصطدم بحد محاولات الدخول.
// يحتاج createAdmin قبله (الخادم يتأكد أن الأدمن موجود)
export const adminAgent = async () => {
  const admin = await Admin.findOne({ email: ADMIN.email }).orFail();
  const token = signToken(admin.id, admin.email, admin.sessionVersion ?? 0);
  return request.agent(app).set("Cookie", `${COOKIE_NAME}=${token}`);
};

// صورة كأنها مرفوعة عبر /api/uploads
export const image = (name: string) => ({
  url: `https://res.cloudinary.com/test-cloud/image/upload/book-portfolio/${name}.jpg`,
  publicId: `book-portfolio/${name}`,
  width: 1200,
  height: 1800,
});
