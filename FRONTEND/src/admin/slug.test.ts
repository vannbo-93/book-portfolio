import { describe, expect, it } from "vitest";
import { slugFinal, slugTyping } from "./slug";
import { FORMATS } from "../data/formats";
import { BOOK_FORMATS } from "../../../BACKEND/src/lib/formats";
import { slugify } from "../../../BACKEND/src/lib/slug";

describe("slug while typing", () => {
  it("keeps the trailing dash so the next word can be typed", () => {
    expect(slugTyping("The Tiny ")).toBe("the-tiny-");
    expect(slugTyping("Résumé")).toBe("resume");
  });
  it("removes the trailing dash on save", () => {
    expect(slugFinal("The Tiny Guide ")).toBe("the-tiny-guide");
    expect(slugFinal("  !!Hello")).toBe("hello");
  });
  it("spells out œ, æ and ß instead of dropping them", () => {
    expect(slugFinal("Œuvre complète")).toBe("oeuvre-complete");
    expect(slugFinal("Cœur de sœur")).toBe("coeur-de-soeur");
    expect(slugFinal("Straße")).toBe("strasse");
    expect(slugFinal("Æsop's Fables")).toBe("aesop-s-fables");
  });
});

// ملفات الخادم المستوردة هنا دوال خالصة (لا Node ولا env)، وتُستورد في الاختبارات فقط، لا في الموقع
describe("frontend and backend stay in sync", () => {
  it("has the same book formats as the API", () => {
    expect(Object.keys(FORMATS).sort()).toEqual([...BOOK_FORMATS].sort());
  });

  // الواجهة والخادم يكتبان الـ slug كلٌّ بدالته: يجب أن ينتجا الشيء نفسه دائمًا
  it("builds the same slug as the API", () => {
    const titles = [
      "The Silent Sea!",
      "  Résumé — 2024  ",
      "Crème brûlée à la française",
      "Rock & Roll: Vol. 2",
      "دليل Guide 2024",
      "كتاب",
      "Œuvre, Cœur, Æsop, Straße",
      "ﬁnal Ⅻ １２３ İstanbul",
      "word ".repeat(40),
      `! ${"a".repeat(100)}`,
      `${"x".repeat(79)} y`,
    ];
    // وآلاف العناوين العشوائية من كلمات صعبة (ثابتة: نفس العناوين كل مرة)
    const words = [
      "a",
      "Book",
      "Œuvre",
      "Straße",
      "résumé",
      "!",
      "&",
      "كتاب",
      "2024",
      "æ",
      "ﬁ",
      "—",
      " ",
    ];
    let seed = 7;
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 3000; i++)
      titles.push(
        Array.from(
          { length: 1 + Math.floor(random() * 40) },
          () => words[Math.floor(random() * words.length)],
        ).join(random() < 0.7 ? " " : ""),
      );

    for (const t of titles) expect(slugFinal(t), t).toBe(slugify(t));
  });
});
