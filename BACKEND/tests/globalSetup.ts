import { MongoMemoryServer } from "mongodb-memory-server";

// تشغيل MongoDB مؤقت مرة واحدة لكل الاختبارات، وإيقافه في النهاية
let mongo: MongoMemoryServer;

export async function setup() {
  mongo = await MongoMemoryServer.create();
  process.env.TEST_MONGO_BASE = mongo.getUri();
}

export async function teardown() {
  await mongo?.stop();
}
