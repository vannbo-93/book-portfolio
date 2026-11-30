import { describe, expect, it } from "vitest";
import { slugify, SLUG_PATTERN } from "../src/lib/slug.js";
import { deviceOf, isBot, sourceOf } from "../src/lib/visitor.js";
import { isCmykJpeg } from "../src/lib/imageInfo.js";
import { collectMedia, isOwnMedia } from "../src/services/media.js";

describe("slugify", () => {
  it("turns a title into a URL slug", () => {
    expect(slugify("The Silent Sea!")).toBe("the-silent-sea");
    expect(slugify("  Résumé — 2024  ")).toBe("resume-2024");
  });
  it("removes French accents", () => {
    expect(slugify("Crème brûlée à la française")).toBe(
      "creme-brulee-a-la-francaise",
    );
    expect(slugify("Ça va? Où est l'hôtel")).toBe("ca-va-ou-est-l-hotel");
    expect(slugify("Noël")).toBe("noel");
  });
  it("turns symbols into single dashes", () => {
    expect(slugify("Rock & Roll: Vol. 2")).toBe("rock-roll-vol-2");
    expect(slugify("!!!Hello")).toBe("hello");
    expect(slugify("100% Pure")).toBe("100-pure");
  });
  it("drops non-Latin letters (Arabic titles need a manual slug)", () => {
    expect(slugify("كتاب")).toBe("");
    expect(slugify("دليل Guide 2024")).toBe("guide-2024");
  });
  it("is limited to 80 characters and always matches SLUG_PATTERN", () => {
    for (const title of [
      "word ".repeat(40),
      `! ${"word ".repeat(40)}`,
      `${"x".repeat(79)} y`,
    ]) {
      const slug = slugify(title);
      expect(slug.length).toBeLessThanOrEqual(80);
      expect(slug).toMatch(SLUG_PATTERN);
    }
    // عنوان طويل يبدأ برمز: الـ slug يبقى بطول 80 كاملًا
    expect(slugify(`! ${"a".repeat(100)}`)).toBe("a".repeat(80));
  });

  it("spells out œ, æ and ß instead of dropping them", () => {
    expect(slugify("Œuvre complète")).toBe("oeuvre-complete");
    expect(slugify("Cœur de sœur")).toBe("coeur-de-soeur");
    expect(slugify("Straße")).toBe("strasse");
    expect(slugify("Æsop's Fables")).toBe("aesop-s-fables");
  });

  // روابط الكتب الموجودة يجب ألا تتغير: النتيجة مطابقة للسلوك القديم (قبل الإصلاح)،
  // والفروق المسموحة فقط: حذف الشرطة الأخيرة التي كانت تجعل الـ slug غير صالح،
  // وكتابة œ وæ وß بدل حذفها (لذلك ليست في كلمات هذا الاختبار). الكتب المحفوظة لا تتأثر: رابطها مخزّن
  it("gives the same slugs as before, except the broken trailing dash", () => {
    const legacy = (t: string) =>
      t
        .normalize("NFKD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "")
        .slice(0, 80);
    const words = [
      "a",
      "book",
      "the",
      "sea",
      "résumé",
      "!",
      "&",
      "كتاب",
      "2024",
      "x",
    ];
    let seed = 1;
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647; // ثابت: نفس العناوين كل مرة
    for (let i = 0; i < 5000; i++) {
      const count = 1 + Math.floor(random() * 45);
      const title = Array.from(
        { length: count },
        () => words[Math.floor(random() * words.length)],
      ).join(random() < 0.8 ? " " : "");
      expect(slugify(title), title).toBe(legacy(title).replace(/-+$/, ""));
    }
  });
});

describe("visitor", () => {
  const iphone =
    "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148";
  const own = ["ussainisawi.com"];

  it("detects bots and empty user agents", () => {
    expect(isBot("")).toBe(true);
    expect(isBot("Googlebot/2.1")).toBe(true);
    expect(isBot("WhatsApp/2.23")).toBe(true);
    expect(isBot(iphone)).toBe(false);
  });

  it("classifies devices", () => {
    expect(deviceOf(iphone)).toBe("mobile");
    expect(deviceOf("Mozilla/5.0 (iPad; CPU OS 17_0)")).toBe("tablet");
    expect(deviceOf("Mozilla/5.0 (Windows NT 10.0; Win64; x64)")).toBe(
      "desktop",
    );
  });

  it("finds the traffic source", () => {
    expect(sourceOf("", "", "ig", own)).toEqual({ source: "instagram" });
    expect(sourceOf(`${iphone} Instagram 300.0`, "", "", own)).toEqual({
      source: "instagram",
    });
    expect(sourceOf("", "www.google.com", "", own)).toEqual({
      source: "google",
    });
    expect(sourceOf("", "www.ussainisawi.com", "", own)).toEqual({
      source: "direct",
    });
    expect(sourceOf("", "", "", own)).toEqual({ source: "direct" });
    expect(sourceOf("", "blog.example.org", "", own)).toEqual({
      source: "other websites",
      referrer: "blog.example.org",
    });
  });

  // المصدر من اسم الموقع: النطاق نفسه أو نطاق فرعي منه فقط، لا اسم يشبهه
  const from = (host: string) => sourceOf("", host, "", own).source;

  it("does not count lookalike domains as the site itself", () => {
    expect(from("shop.ussainisawi.com")).toBe("direct");
    expect(from("WWW.USSAINISAWI.COM")).toBe("direct");
    for (const fake of [
      "ussainisawi.com.evil.org",
      "fake-ussainisawi.com",
      "evilussainisawi.com",
    ])
      expect(sourceOf("", fake, "", own)).toEqual({
        source: "other websites",
        referrer: fake,
      });
  });

  it("recognises Google and Pinterest country sites, but not lookalikes", () => {
    for (const host of [
      "google.com",
      "www.google.fr",
      "google.co.uk",
      "google.com.br",
    ])
      expect(from(host), host).toBe("google");
    expect(from("pinterest.fr")).toBe("pinterest");
    expect(from("pin.it")).toBe("pinterest");
    for (const host of [
      "google.evil.com",
      "google.com.evil.org",
      "google.evil.co",
      "notgoogle.com",
      "pinterest.com.evil.org",
    ])
      expect(from(host), host).toBe("other websites");
  });

  it("counts Gemini as an AI assistant, not as Google search", () => {
    expect(from("gemini.google.com")).toBe("ai assistants");
    expect(from("chatgpt.com")).toBe("ai assistants");
  });
});

describe("isCmykJpeg", () => {
  // رأس JPEG صغير: SOI ثم مقطع SOF0 بعدد قنوات محدد
  const jpeg = (channels: number) =>
    Buffer.from([
      0xff,
      0xd8,
      0xff,
      0xc0,
      0x00,
      0x11,
      0x08,
      0x00,
      0x10,
      0x00,
      0x10,
      channels,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
    ]);

  it("detects CMYK (4 channels) and ignores RGB", () => {
    expect(isCmykJpeg(jpeg(4))).toBe(true);
    expect(isCmykJpeg(jpeg(3))).toBe(false);
  });
  it("returns false for non-JPEG data", () => {
    expect(isCmykJpeg(Buffer.from("not an image"))).toBe(false);
    expect(isCmykJpeg(Buffer.alloc(0))).toBe(false);
  });

  // ملف حقيقي فيه مقاطع كثيرة قبل SOF. نفس ترتيب og-image.jpg في الواجهة:
  // APP0 (JFIF)، APP1 (EXIF وXMP)، APP13 (Photoshop)، APP2 (ملف الألوان)، DQT، ثم SOF
  const segment = (marker: number, size: number, fill = 0x41) => [
    0xff,
    marker,
    (size + 2) >> 8,
    (size + 2) & 0xff,
    ...Array<number>(size).fill(fill),
  ];
  const sof = (marker: number, channels: number) =>
    segment(marker, 15).map((b, i) => (i === 9 ? channels : i > 4 ? 0 : b));
  const file = (...parts: number[][]) =>
    Buffer.from([0xff, 0xd8, ...parts.flat()]);
  const before = [
    segment(0xe0, 14),
    segment(0xe1, 300),
    segment(0xe1, 500),
    segment(0xed, 80),
    segment(0xe2, 600),
    segment(0xdb, 67),
  ];

  it("skips the segments real files have before the colour header", () => {
    expect(isCmykJpeg(file(...before, sof(0xc0, 4)))).toBe(true);
    expect(isCmykJpeg(file(...before, sof(0xc0, 3)))).toBe(false);
    // Photoshop يضيف APP14 (Adobe) لملفات CMYK
    expect(isCmykJpeg(file(segment(0xee, 12), sof(0xc0, 4)))).toBe(true);
  });

  it("reads progressive JPEGs (SOF2) too", () => {
    expect(isCmykJpeg(file(...before, sof(0xc2, 4)))).toBe(true);
    expect(isCmykJpeg(file(...before, sof(0xc2, 3)))).toBe(false);
  });

  it("does not mistake a Huffman table (C4) for the colour header", () => {
    // جدول DHT بالقيمة 4 في نفس موضع عدد القنوات: يُتخطى، والقرار من SOF بعده
    expect(isCmykJpeg(file(segment(0xc4, 30, 4), sof(0xc0, 3)))).toBe(false);
  });

  it("returns false without crashing on damaged files", () => {
    // طول المقطع أكبر من الملف
    expect(
      isCmykJpeg(file([0xff, 0xe1, 0xff, 0xff, ...Array<number>(40).fill(0)])),
    ).toBe(false);
    // الملف ينقطع داخل SOF
    expect(isCmykJpeg(file(...before, sof(0xc0, 4).slice(0, 6)))).toBe(false);
    // بايتات عشوائية بعد بداية JPEG: لا استثناء ولا حلقة لا تنتهي
    let seed = 7;
    const random = () => (seed = (seed * 16807) % 2147483647) % 256;
    for (let n = 0; n < 2000; n++) {
      const bytes = Array.from({ length: 2 + (n % 80) }, () =>
        random() < 100 ? 0xff : random(),
      );
      expect(() => isCmykJpeg(file(bytes))).not.toThrow();
    }
  });
});

describe("media", () => {
  it("only accepts files inside the site folder", () => {
    expect(isOwnMedia("book-portfolio/covers/a")).toBe(true);
    expect(isOwnMedia("other-folder/a")).toBe(false);
    expect(isOwnMedia("book-portfolio-evil/a")).toBe(false);
  });
  it("collects every publicId in a nested object", () => {
    const found = collectMedia({
      cover: { publicId: "book-portfolio/c", resourceType: "image" },
      spreads: [{ publicId: "book-portfolio/s1" }],
      videos: { hero: { publicId: "book-portfolio/v", resourceType: "video" } },
    });
    expect(found).toEqual([
      { publicId: "book-portfolio/c", resourceType: "image" },
      { publicId: "book-portfolio/s1", resourceType: "image" },
      { publicId: "book-portfolio/v", resourceType: "video" },
    ]);
  });
});
