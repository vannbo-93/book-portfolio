/** @format */
// تحويل ردود الخادم إلى محتوى الموقع (loadSiteData)، مع ردود MSW الوهمية
import { describe, expect, it } from "vitest";
import { http, HttpResponse } from "msw";
import { server } from "../mocks/server";
import { fixtures } from "../mocks/handlers";
import { API_URL } from "../lib/api";
import { loadSiteData } from "./siteData";

const withContent = (content: Partial<typeof fixtures.content>) =>
  server.use(
    http.get(`${API_URL}/api/content`, () =>
      HttpResponse.json({ ...fixtures.content, ...content }),
    ),
  );

const cover = (title: string, bookSlug?: string) => ({
  title,
  bookSlug,
  image: {
    url: "https://res.cloudinary.com/demo/image/upload/v1/test/c.jpg",
    width: 900,
    height: 1350,
  },
});

describe("loadSiteData", () => {
  it("skips books without a cover", async () => {
    const { books } = await loadSiteData();
    expect(books.map((b) => b.slug)).toEqual(["blue-journal"]);
  });

  it("uses book covers and spreads when no exclusive covers exist", async () => {
    const { covers } = await loadSiteData();
    expect(covers.map((c) => c.title)).toEqual([
      "Blue Journal",
      "Blue Journal · 01",
    ]);
    expect(covers.every((c) => c.href === "/books/blue-journal")).toBe(true);
  });

  it("links an exclusive cover to its book by slug or title, else to /work", async () => {
    withContent({
      covers: [
        cover("By slug", "BLUE-JOURNAL"),
        cover("By title", " blue journal "),
        cover("Draft or typo", "missing-book"),
        cover("No link"),
      ],
    } as never);
    const { covers } = await loadSiteData();
    expect(covers.map((c) => c.href)).toEqual([
      "/books/blue-journal",
      "/books/blue-journal",
      "/work",
      "/work",
    ]);
  });

  it("shows the availability text that matches the status", async () => {
    expect((await loadSiteData()).settings.availability).toBe(
      "Available for new projects",
    );
    server.use(
      http.get(`${API_URL}/api/settings`, () =>
        HttpResponse.json({
          settings: { ...fixtures.settings, available: false, timezone: "" },
        }),
      ),
    );
    const { settings } = await loadSiteData();
    expect(settings.availability).toBe("Booked until next month");
    expect(settings.timezone).toBe("UTC");
  });

  it("prepares videos and the 3D book covers from the settings", async () => {
    const video = {
      url: "https://res.cloudinary.com/demo/video/upload/v1/test/reel.mp4",
      width: 1920,
      height: 1080,
    };
    server.use(
      http.get(`${API_URL}/api/settings`, () =>
        HttpResponse.json({
          settings: {
            ...fixtures.settings,
            videos: { reel: video, stackLeft: null, stackRight: null },
            fanPages: [
              {
                url: "https://res.cloudinary.com/demo/image/upload/v1/test/fan.jpg",
                width: 900,
                height: 1350,
              },
            ],
          },
        }),
      ),
    );
    const { settings } = await loadSiteData();
    expect(settings.videos.reel?.src).toContain("/reel.mp4");
    expect(settings.videos.reel?.poster).toBeTruthy();
    expect(settings.videos.stackLeft).toBeUndefined();
    expect(settings.fanPages).toEqual([
      { src: expect.stringContaining("/fan.jpg"), alt: "" },
    ]);
  });

  it("fails when any of the three requests fails", async () => {
    server.use(
      http.get(`${API_URL}/api/content`, () =>
        HttpResponse.json({ message: "Server error" }, { status: 500 }),
      ),
    );
    await expect(loadSiteData()).rejects.toThrow("Server error");
  });
});
