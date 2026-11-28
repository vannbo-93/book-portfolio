import { beforeEach, describe, expect, it, vi } from "vitest";
import request from "supertest";
import type TestAgent from "supertest/lib/agent.js";
import app from "../src/app.js";
import { DailyStat } from "../src/models/DailyStat.js";
import { Message } from "../src/models/Message.js";
import { Book } from "../src/models/Book.js";
import { createAdmin, image, loggedInAgent } from "./helpers.js";

const IPHONE =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148";
const DESKTOP = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/130.0";

const dayKey = (offset = 0) =>
  new Date(Date.now() + offset * 86_400_000).toISOString().slice(0, 10);

// الواجهة ترسل نصًا (sendBeacon)، لا JSON
const track = (body: unknown, ua = IPHONE) =>
  request(app)
    .post("/api/track")
    .set("User-Agent", ua)
    .set("Content-Type", "text/plain")
    .send(typeof body === "string" ? body : JSON.stringify(body));

// التسجيل يحدث بعد الرد (الزائر لا ينتظره): ننتظر حتى يصل العدد المتوقع.
// المهلة 10 ثوانٍ لا ثانية واحدة (الافتراضي): على جهاز بطيء أو أول تشغيل قد يتأخر الحفظ،
// وينتهي الانتظار فور وصول العدد، فلا يبطئ الحالة العادية
const waitForViews = (views: number) =>
  vi.waitFor(
    async () => {
      const day = await DailyStat.findById(dayKey()).lean();
      expect(day?.views ?? 0).toBe(views);
    },
    { timeout: 10_000, interval: 50 },
  );

let agent: TestAgent;

beforeEach(async () => {
  await createAdmin();
  agent = await loggedInAgent();
});

const report = async (days = 30) =>
  (await agent.get(`/api/admin/analytics?days=${days}`).expect(200)).body;

describe("tracking visits", () => {
  it("counts a view, a visitor with their device, and a visit with its source", async () => {
    await track({
      p: "/work",
      v: true,
      s: true,
      r: "https://blog.example.org/post",
    }).expect(204);
    await waitForViews(1);

    const r = await report();
    expect(r.totals).toMatchObject({ views: 1, visits: 1, visitors: 1 });
    expect(r.pages).toEqual([{ key: "/work", count: 1 }]);
    expect(r.devices).toEqual([{ key: "mobile", count: 1 }]);
    expect(r.sources).toEqual([{ key: "other websites", count: 1 }]);
    // اسم موقع فيه نقاط: يُحفظ مرمّزًا (MongoDB لا يقبل "." في المفاتيح) ويعود كما هو
    expect(r.referrers).toEqual([{ key: "blog.example.org", count: 1 }]);
  });

  it("counts the visitor and the source only when the browser says it is new", async () => {
    await track({ p: "/", v: true, s: true }).expect(204);
    await track({ p: "/work" }).expect(204);
    await track({ p: "/contact" }, DESKTOP).expect(204);
    await waitForViews(3);

    const r = await report();
    expect(r.totals).toMatchObject({ views: 3, visits: 1, visitors: 1 });
    expect(r.sources).toEqual([{ key: "direct", count: 1 }]);
  });

  it("recognises Instagram from the bio link", async () => {
    await track({ p: "/", s: true, u: "ig" }).expect(204);
    await waitForViews(1);
    expect((await report()).sources).toEqual([{ key: "instagram", count: 1 }]);
  });

  it("cleans up paths and groups unknown ones as 'other'", async () => {
    await track({ p: "/Work/?utm_source=x#top" }).expect(204);
    await track({ p: "/books/Blue-Journal" }).expect(204);
    await track({ p: "/wp-login.php" }).expect(204);
    await track({ p: "/admin/books" }).expect(204);
    await waitForViews(4);

    const pages = Object.fromEntries(
      (await report()).pages.map((p: { key: string; count: number }) => [
        p.key,
        p.count,
      ]),
    );
    expect(pages).toEqual({ "/work": 1, "/books/blue-journal": 1, other: 2 });
  });

  it("ignores bots and broken requests, and always answers 204", async () => {
    await track({ p: "/" }, "Googlebot/2.1").expect(204);
    await track({ p: "/" }, "").expect(204);
    await track("not json").expect(204);
    await track({ p: 123 }).expect(204);
    await track({ p: "/" }).expect(204); // الوحيد الذي يُحسب
    await waitForViews(1);
  });
});

describe("analytics report", () => {
  it("requires login and a valid number of days", async () => {
    await request(app).get("/api/admin/analytics").expect(401);
    await agent.get("/api/admin/analytics?days=0").expect(400);
    await agent.get("/api/admin/analytics?days=366").expect(400);
  });

  it("returns every day of the period, with zeros for days without visits", async () => {
    await DailyStat.create({
      _id: dayKey(-2),
      date: new Date(`${dayKey(-2)}T00:00:00Z`),
      views: 5,
      visits: 2,
      visitors: 2,
    });
    const r = await report(7);
    expect(r.series).toHaveLength(7);
    expect(r.series.at(-1).date).toBe(dayKey());
    expect(
      r.series.find((d: { date: string }) => d.date === dayKey(-2)),
    ).toEqual({
      date: dayKey(-2),
      views: 5,
      visits: 2,
      visitors: 2,
    });
    expect(
      r.series.filter((d: { views: number }) => d.views === 0),
    ).toHaveLength(6);
  });

  it("compares with the previous period and counts messages", async () => {
    const stat = (offset: number, views: number) => ({
      _id: dayKey(offset),
      date: new Date(`${dayKey(offset)}T00:00:00Z`),
      views,
      pages: { "/books/live": views },
    });
    // آخر 7 أيام: اليوم و-6. الفترة السابقة: -7 إلى -13. وما قبلها لا يُحسب
    await DailyStat.create([
      stat(0, 4),
      stat(-6, 6),
      stat(-7, 3),
      stat(-13, 2),
      stat(-14, 100),
    ]);
    await Message.create([
      { name: "A", email: "a@example.com", message: "Hello now" },
      {
        name: "B",
        email: "b@example.com",
        message: "Hello before",
        createdAt: new Date(Date.now() - 9 * 86_400_000),
      },
    ]);
    await Book.create({
      slug: "live",
      title: "Live Book",
      year: 2025,
      cover: image("live"),
      status: "published",
    });

    const r = await report(7);
    expect(r.totals).toMatchObject({ views: 10, messages: 1 });
    expect(r.previous).toMatchObject({ views: 5, messages: 1 });
    expect(r.pages).toEqual([{ key: "/books/live", count: 10 }]);
    // أسماء الكتب لعرض "أكثر الكتب مشاهدة" بعناوينها
    expect(r.bookTitles).toEqual({ live: "Live Book" });
  });
});
