import { afterEach, describe, expect, it, vi } from "vitest";
import { api, API_URL, ApiError, NETWORK_ERROR } from "./api";

const reply = (status: number, body?: unknown) =>
  vi.fn(
    async () =>
      new Response(body === undefined ? null : JSON.stringify(body), {
        status,
      }),
  );

afterEach(() => vi.unstubAllGlobals());

describe("api", () => {
  it("sends JSON with the session cookie and returns the data", async () => {
    const fetchMock = reply(200, { ok: true });
    vi.stubGlobal("fetch", fetchMock);
    await expect(
      api("/api/x", { method: "POST", body: JSON.stringify({ a: 1 }) }),
    ).resolves.toEqual({ ok: true });
    const [url, init] = fetchMock.mock.calls[0] as unknown as [
      string,
      RequestInit,
    ];
    // من API_URL نفسه، لا عنوان مكتوب: الاختبار يعمل مهما كان VITE_API_URL على الجهاز
    expect(url).toBe(`${API_URL}/api/x`);
    expect(init.credentials).toBe("include");
    expect(init.headers).toMatchObject({ "Content-Type": "application/json" });
  });

  it("lets the browser set Content-Type for file uploads", async () => {
    // FormData: المتصفح يضع النوع مع الـ boundary الذي يفصل أجزاء الملف. لو وضعناه نحن انكسر الرفع
    const fetchMock = reply(201, { media: [] });
    vi.stubGlobal("fetch", fetchMock);
    await api("/api/uploads", { method: "POST", body: new FormData() });
    const [, init] = fetchMock.mock.calls[0] as unknown as [
      string,
      RequestInit,
    ];
    expect(new Headers(init.headers).has("Content-Type")).toBe(false);
    expect(init.credentials).toBe("include"); // الرفع للأدمن: الجلسة تُرسل
  });

  it("turns a network failure into a clear error", async () => {
    // fetch لا يرجع ردًا أصلًا بل يرمي، بنص يختلف من متصفح لآخر
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new TypeError("Failed to fetch");
      }),
    );
    const err = await api("/api/x").catch((e) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect(err).toMatchObject({ status: 0, message: NETWORK_ERROR });
  });

  it("does not turn a deliberate cancel into a network error", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new DOMException("The operation was aborted.", "AbortError");
      }),
    );
    const err = await api("/api/x").catch((e) => e);
    expect(err).not.toBeInstanceOf(ApiError);
    expect(err).toMatchObject({ name: "AbortError" });
  });

  it("returns null for 204 No Content", async () => {
    vi.stubGlobal("fetch", reply(204));
    await expect(api("/api/x")).resolves.toBeNull();
  });

  it("shows the first field error instead of the generic message", async () => {
    vi.stubGlobal(
      "fetch",
      reply(400, {
        message: "Invalid data",
        details: [{ field: "email", message: "Invalid email" }],
      }),
    );
    await expect(api("/api/x")).rejects.toEqual(
      new ApiError(400, "Invalid email"),
    );
  });

  it("falls back to a status message when the body is not JSON", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("<html>", { status: 502 })),
    );
    const err = await api("/api/x").catch((e) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect(err).toMatchObject({ status: 502, message: "Request failed (502)" });
  });
});
