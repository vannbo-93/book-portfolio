import request from "supertest";
import app from "../src/app.js";
import { Admin, hashPassword } from "../src/models/Admin.js";

export const ADMIN = {
  email: "admin@example.com",
  password: "correct-horse-battery",
};

export const createAdmin = async () =>
  Admin.create({
    email: ADMIN.email,
    passwordHash: await hashPassword(ADMIN.password),
  });

// عميل يحتفظ بكوكي الجلسة بعد تسجيل الدخول
export const loggedInAgent = async () => {
  const agent = request.agent(app);
  await agent.post("/api/auth/login").send(ADMIN).expect(200);
  return agent;
};

// صورة كأنها مرفوعة عبر /api/uploads
export const image = (name: string) => ({
  url: `https://res.cloudinary.com/test-cloud/image/upload/book-portfolio/${name}.jpg`,
  publicId: `book-portfolio/${name}`,
  width: 1200,
  height: 1800,
});
