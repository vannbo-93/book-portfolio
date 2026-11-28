import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, beforeEach } from "vitest";
import mongoose from "mongoose";

// قيم تجريبية تُضبط قبل تحميل الخادم. ملف .env الحقيقي لا يغيّرها (dotenv لا يكتب فوق قيمة موجودة)،
// فلا تُرسل الاختبارات بريدًا، ولا تتصل بـ Cloudinary، ولا تعيد بناء الموقع.
// كل ملف اختبار يأخذ قاعدة بيانات مستقلة.
const base = process.env.TEST_MONGO_BASE!.replace(/\/?$/, "/");
Object.assign(process.env, {
  NODE_ENV: "test",
  MONGODB_URI: `${base}test-${randomUUID()}`,
  CLIENT_URL: "http://localhost:5173",
  JWT_SECRET: "test-secret-that-is-at-least-32-characters-long",
  CLOUDINARY_CLOUD_NAME: "test-cloud",
  CLOUDINARY_API_KEY: "test-key",
  CLOUDINARY_API_SECRET: "test-secret",
  CLOUDINARY_FOLDER: "book-portfolio",
  SMTP_HOST: "",
  SMTP_USER: "",
  SMTP_PASS: "",
  NOTIFY_EMAIL: "",
  SITE_DEPLOY_HOOK: "",
  BACKUP_EVERY_DAYS: "0",
  BACKUP_EMAIL: "",
});

beforeAll(async () => {
  await mongoose.connect(process.env.MONGODB_URI!);
});

// كل اختبار يبدأ بقاعدة بيانات فارغة
beforeEach(async () => {
  const collections = await mongoose.connection.db!.collections();
  await Promise.all(collections.map((c) => c.deleteMany({})));
});

afterAll(async () => {
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});
