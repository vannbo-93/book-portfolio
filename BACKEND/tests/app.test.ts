import { describe, expect, it } from "vitest";
import request from "supertest";
import app from "../src/app.js";

describe("app", () => {
  it("GET /api/health reports the database connection", async () => {
    const res = await request(app).get("/api/health").expect(200);
    expect(res.body).toMatchObject({ status: "ok", db: "connected" });
  });

  it("unknown routes return 404 JSON", async () => {
    const res = await request(app).get("/api/nope").expect(404);
    expect(res.body.message).toContain("Route not found");
  });

  it("sends security headers (helmet)", async () => {
    const res = await request(app).get("/api/health");
    expect(res.headers["x-content-type-options"]).toBe("nosniff");
  });

  it("allows CORS only from the frontend", async () => {
    const ok = await request(app)
      .get("/api/health")
      .set("Origin", "http://localhost:5173");
    expect(ok.headers["access-control-allow-origin"]).toBe(
      "http://localhost:5173",
    );
    const bad = await request(app)
      .get("/api/health")
      .set("Origin", "https://evil.example");
    expect(bad.headers["access-control-allow-origin"]).toBeUndefined();
  });
});
