import { describe, expect, it } from "vitest";
import { slugFinal, slugTyping } from "./slug";
import { FORMATS } from "../data/formats";
import { BOOK_FORMATS } from "../../../BACKEND/src/lib/formats";

describe("slug while typing", () => {
  it("keeps the trailing dash so the next word can be typed", () => {
    expect(slugTyping("The Tiny ")).toBe("the-tiny-");
    expect(slugTyping("Résumé")).toBe("resume");
  });
  it("removes the trailing dash on save", () => {
    expect(slugFinal("The Tiny Guide ")).toBe("the-tiny-guide");
    expect(slugFinal("  !!Hello")).toBe("hello");
  });
});

describe("frontend and backend stay in sync", () => {
  it("has the same book formats as the API", () => {
    expect(Object.keys(FORMATS).sort()).toEqual([...BOOK_FORMATS].sort());
  });
});
