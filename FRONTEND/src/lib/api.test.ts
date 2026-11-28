import { afterEach, describe, expect, it, vi } from "vitest";
import { api, ApiError } from "./api";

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
    expect(url).toBe("http://localhost:4000/api/x");
    expect(init.credentials).toBe("include");
    expect(init.headers).toMatchObject({ "Content-Type": "application/json" });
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
