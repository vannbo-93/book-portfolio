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
  it("drops non-Latin letters (Arabic titles need a manual slug)", () => {
    expect(slugify("كتاب")).toBe("");
  });
  it("is limited to 80 characters and always matches SLUG_PATTERN", () => {
    const slug = slugify("word ".repeat(40));
    expect(slug.length).toBeLessThanOrEqual(80);
    expect(slug).toMatch(SLUG_PATTERN);
  });
});

describe("visitor", () => {
  const iphone = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148";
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
    expect(deviceOf("Mozilla/5.0 (Windows NT 10.0; Win64; x64)")).toBe("desktop");
  });

  it("finds the traffic source", () => {
    expect(sourceOf("", "", "ig", own)).toEqual({ source: "instagram" });
    expect(sourceOf(`${iphone} Instagram 300.0`, "", "", own)).toEqual({ source: "instagram" });
    expect(sourceOf("", "www.google.com", "", own)).toEqual({ source: "google" });
    expect(sourceOf("", "www.ussainisawi.com", "", own)).toEqual({ source: "direct" });
    expect(sourceOf("", "", "", own)).toEqual({ source: "direct" });
    expect(sourceOf("", "blog.example.org", "", own)).toEqual({ source: "other websites", referrer: "blog.example.org" });
  });
});

describe("isCmykJpeg", () => {
  // رأس JPEG صغير: SOI ثم مقطع SOF0 بعدد قنوات محدد
  const jpeg = (channels: number) =>
    Buffer.from([0xff, 0xd8, 0xff, 0xc0, 0x00, 0x11, 0x08, 0x00, 0x10, 0x00, 0x10, channels, 0, 0, 0, 0, 0, 0, 0, 0]);

  it("detects CMYK (4 channels) and ignores RGB", () => {
    expect(isCmykJpeg(jpeg(4))).toBe(true);
    expect(isCmykJpeg(jpeg(3))).toBe(false);
  });
  it("returns false for non-JPEG data", () => {
    expect(isCmykJpeg(Buffer.from("not an image"))).toBe(false);
    expect(isCmykJpeg(Buffer.alloc(0))).toBe(false);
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
