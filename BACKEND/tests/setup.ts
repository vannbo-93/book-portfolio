import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, beforeEach } from "vitest";
import mongoose from "mongoose";

// قيم تجريبية تُضبط قبل تحميل الخادم. ملف .env الحقيقي لا يغيّرها (dotenv لا يكتب فوق قيمة موجودة)،
// فلا تُرسل الاختبارات بريدًا، ولا تتصل بـ Cloudinary، ولا تعيد بناء الموقع.
// كل ملف اختبار يأخذ قاعدة بيانات مستقلة.
const base = process.env.TEST_MONGO_BASE!.replace(/\/?$/, "/");
// عنوان القاعدة المؤقتة في ثابت خاص بهذا الملف: الاتصال والمسح يعتمدان عليه هو،
// لا على process.env الذي قد يغيّره ملف آخر (مثل dotenv بخيار override) فيشير إلى القاعدة الحقيقية
const DB_URI = `${base}test-${randomUUID()}`;
Object.assign(process.env, {
  NODE_ENV: "test",
  MONGODB_URI: DB_URI,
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

// حماية أخيرة قبل أي مسح: فقط قاعدة اختبار مؤقتة (test-…) على هذا الجهاز
const assertTestDb = () => {
  const { name, host } = mongoose.connection;
  if (!name?.startsWith("test-") || host !== "127.0.0.1")
    throw new Error(`Refusing to wipe a non-test database (${host}/${name})`);
};

beforeAll(async () => {
  await mongoose.connect(DB_URI);
  assertTestDb();
});

// كل اختبار يبدأ بقاعدة بيانات فارغة
beforeEach(async () => {
  assertTestDb();
  const collections = await mongoose.connection.db!.collections();
  await Promise.all(collections.map((c) => c.deleteMany({})));
});

afterAll(async () => {
  assertTestDb();
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});
