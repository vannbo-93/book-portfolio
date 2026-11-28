import { describe, expect, it } from "vitest";
import { matchesDeclaredType } from "../src/lib/fileSignature.js";

const bytes = (...parts: (number[] | string)[]) =>
  Buffer.concat(
    parts.map((p) =>
      typeof p === "string" ? Buffer.from(p, "latin1") : Buffer.from(p),
    ),
  );

// صندوق ftyp: الحجم، "ftyp"، العلامة الرئيسية، الإصدار، العلامات المتوافقة
const ftyp = (major: string, ...compatible: string[]) => {
  const size = 16 + compatible.length * 4;
  return bytes(
    [0, 0, 0, size],
    "ftyp",
    major,
    [0, 0, 0, 0],
    compatible.join(""),
  );
};

// أمثلة حقيقية لبداية كل نوع
const FILES = {
  jpeg: bytes([0xff, 0xd8, 0xff, 0xe0, 0, 0x10], "JFIF"),
  png: bytes(
    [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0x0d],
    "IHDR",
  ),
  webp: bytes("RIFF", [0x24, 0, 0, 0], "WEBPVP8 "),
  avif: ftyp("avif", "mif1", "miaf"),
  avifCompatible: ftyp("mif1", "avif", "miaf"),
  mp4: ftyp("isom", "isom", "mp41"),
  iphoneMov: ftyp("qt  ", "qt  "),
  oldMov: bytes([0, 0, 0, 8], "wide", [0, 0, 0, 0], "mdat"),
  webm: bytes([0x1a, 0x45, 0xdf, 0xa3, 0x9f, 0x42, 0x86, 0x81]),
  html: bytes("<!doctype html><script>"),
  empty: Buffer.alloc(0),
};

describe("matchesDeclaredType", () => {
  it.each([
    ["jpeg", "image/jpeg"],
    ["png", "image/png"],
    ["webp", "image/webp"],
    ["avif", "image/avif"],
    ["avifCompatible", "image/avif"],
    ["mp4", "video/mp4"],
    ["iphoneMov", "video/quicktime"],
    ["oldMov", "video/quicktime"],
    ["mp4", "video/quicktime"], // بعض الهواتف ترسل MP4 بنوع QuickTime
    ["webm", "video/webm"],
  ] as const)("accepts a real %s as %s", (file, type) => {
    expect(matchesDeclaredType(FILES[file], type)).toBe(true);
  });

  it.each([
    ["html", "image/jpeg"],
    ["png", "image/jpeg"],
    ["jpeg", "image/png"],
    ["webp", "image/png"],
    ["mp4", "image/avif"],
    ["avif", "video/mp4"], // صورة AVIF ليست فيديو
    ["avif", "video/quicktime"],
    ["webm", "video/mp4"],
    ["html", "video/webm"],
    ["empty", "image/jpeg"],
    ["empty", "video/mp4"],
  ] as const)("rejects %s declared as %s", (file, type) => {
    expect(matchesDeclaredType(FILES[file], type)).toBe(false);
  });

  it("rejects types that are not allowed at all", () => {
    expect(matchesDeclaredType(FILES.html, "text/html")).toBe(false);
    expect(matchesDeclaredType(bytes("<svg>"), "image/svg+xml")).toBe(false);
  });

  it("does not crash on a truncated or broken ftyp box", () => {
    expect(
      matchesDeclaredType(bytes([0xff, 0xff, 0xff, 0xff], "ftyp"), "video/mp4"),
    ).toBe(false);
    expect(
      matchesDeclaredType(bytes([0, 0, 0, 0x40], "ftypisom"), "video/mp4"),
    ).toBe(true);
  });
});
