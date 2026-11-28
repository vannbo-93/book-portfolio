import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// متصفح وهمي: تخزين في الذاكرة، والرابط والموقع السابق، وsendBeacon نفحص ما أُرسل به
const memoryStorage = () => {
  const data = new Map<string, string>();
  return {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
  };
};

let sendBeacon: ReturnType<typeof vi.fn>;
let localStorage: ReturnType<typeof memoryStorage>;
let sessionStorage: ReturnType<typeof memoryStorage>;

const browser = ({ search = "", referrer = "" } = {}) => {
  vi.stubGlobal("window", {
    localStorage,
    sessionStorage,
    location: { search },
  });
  vi.stubGlobal("document", { referrer });
  vi.stubGlobal("navigator", { sendBeacon });
};

// الملف يتذكر آخر صفحة: نسخة جديدة منه لكل اختبار
const load = async () => {
  vi.resetModules();
  return import("./track");
};

const sent = () =>
  sendBeacon.mock.calls.map(([url, body]) => ({
    url,
    body: JSON.parse(body as string),
  }));

beforeEach(() => {
  sendBeacon = vi.fn(() => true);
  localStorage = memoryStorage();
  sessionStorage = memoryStorage();
});

afterEach(() => vi.unstubAllGlobals());

describe("trackPageView", () => {
  it("marks the first page as a new visitor and a new session, with its source", async () => {
    browser({
      search: "?utm_source=ig",
      referrer: "https://www.instagram.com/",
    });
    const { trackPageView } = await load();
    trackPageView("/");

    expect(sent()).toEqual([
      {
        url: "http://localhost:4000/api/track",
        body: {
          p: "/",
          v: true,
          s: true,
          r: "https://www.instagram.com/",
          u: "ig",
        },
      },
    ]);
  });

  it("counts the visitor once a day and the source once a visit", async () => {
    browser({ referrer: "https://google.com/" });
    const { trackPageView } = await load();
    trackPageView("/");
    trackPageView("/work");
    trackPageView("/contact");

    expect(sent().map((s) => s.body)).toEqual([
      { p: "/", v: true, s: true, r: "https://google.com/" },
      { p: "/work" },
      { p: "/contact" },
    ]);
  });

  it("is a new visitor again on another day", async () => {
    browser();
    localStorage.setItem("ussain-seen-day", "2000-01-01");
    sessionStorage.setItem("ussain-session", "1");
    const { trackPageView } = await load();
    trackPageView("/");
    expect(sent()[0].body).toEqual({ p: "/", v: true });
  });

  it("does not count the same page twice in a row", async () => {
    browser();
    const { trackPageView } = await load();
    trackPageView("/work");
    trackPageView("/work");
    expect(sendBeacon).toHaveBeenCalledOnce();
  });

  it("never counts the admin's own visits", async () => {
    browser();
    const { markAsAdmin, trackPageView } = await load();
    markAsAdmin();
    trackPageView("/");
    trackPageView("/work");
    expect(sendBeacon).not.toHaveBeenCalled();
  });

  it("still counts the visit when storage is blocked (private browsing)", async () => {
    const blocked = {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {
        throw new Error("blocked");
      },
    };
    localStorage = blocked as never;
    sessionStorage = blocked as never;
    browser();
    const { trackPageView } = await load();
    expect(() => trackPageView("/")).not.toThrow();
    expect(sent()[0].body).toMatchObject({ p: "/", v: true, s: true });
  });

  it("falls back to fetch when sendBeacon is refused", async () => {
    sendBeacon = vi.fn(() => false);
    const fetchMock = vi.fn(async () => new Response(null, { status: 204 }));
    vi.stubGlobal("fetch", fetchMock);
    browser();
    const { trackPageView } = await load();
    trackPageView("/");
    expect(fetchMock).toHaveBeenCalledWith(
      "http://localhost:4000/api/track",
      expect.objectContaining({ method: "POST", keepalive: true }),
    );
  });
});
