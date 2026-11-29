import { beforeEach, describe, expect, it, vi } from "vitest";
import request from "supertest";
import type TestAgent from "supertest/lib/agent.js";
import app from "../src/app.js";
import { deleteMedia, uploadBuffer } from "../src/services/media.js";
import { createAdmin, adminAgent } from "./helpers.js";

// لا اتصال حقيقي بـ Cloudinary: الرفع والحذف وهميان، ونفحص ما طُلب منهما
vi.mock("../src/services/media.js", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../src/services/media.js")>()),
  uploadBuffer: vi.fn(),
  deleteMedia: vi.fn(),
}));

// رأس JPEG صغير بعدد قنوات محدد: 3 = RGB، 4 = CMYK
const jpeg = (channels: 3 | 4) =>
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

// بداية ملف MP4 حقيقية: صندوق ftyp بالعلامة isom
const mp4 = () =>
  Buffer.concat([
    Buffer.from([0x00, 0x00, 0x00, 0x18]),
    Buffer.from("ftypisom\0\0\x02\0isommp41", "latin1"),
  ]);

let agent: TestAgent;

beforeEach(async () => {
  vi.mocked(uploadBuffer).mockReset();
  vi.mocked(uploadBuffer).mockImplementation(
    async (_buf, resourceType, folder) => ({
      url: `https://res.cloudinary.com/test-cloud/${resourceType}/upload/book-portfolio/${folder}/x`,
      publicId: `book-portfolio/${folder}/x`,
      resourceType,
      width: 1200,
      height: 1800,
      format: resourceType === "image" ? "jpg" : "mp4",
      bytes: 1000,
    }),
  );
  vi.mocked(deleteMedia).mockReset();
  await createAdmin();
  agent = await adminAgent();
});

describe("uploads", () => {
  it("requires login", async () => {
    await request(app)
      .post("/api/uploads")
      .attach("files", jpeg(3), "a.jpg")
      .expect(401);
    await request(app)
      .delete("/api/uploads")
      .send({ publicId: "book-portfolio/x" })
      .expect(401);
    expect(uploadBuffer).not.toHaveBeenCalled();
    expect(deleteMedia).not.toHaveBeenCalled();
  });

  it("uploads images and videos to the right folder and type", async () => {
    const res = await agent
      .post("/api/uploads?folder=books")
      .attach("files", jpeg(3), {
        filename: "cover.jpg",
        contentType: "image/jpeg",
      })
      .attach("files", mp4(), {
        filename: "reel.mp4",
        contentType: "video/mp4",
      })
      .expect(201);

    expect(res.body.media).toHaveLength(2);
    expect(uploadBuffer).toHaveBeenCalledWith(
      expect.any(Buffer),
      "image",
      "books",
    );
    expect(uploadBuffer).toHaveBeenCalledWith(
      expect.any(Buffer),
      "video",
      "books",
    );
    expect(res.body.media[0].cmyk).toBeUndefined();
  });

  it("uses the misc folder by default and rejects unknown folders", async () => {
    await agent
      .post("/api/uploads")
      .attach("files", jpeg(3), {
        filename: "a.jpg",
        contentType: "image/jpeg",
      })
      .expect(201);
    expect(uploadBuffer).toHaveBeenCalledWith(
      expect.any(Buffer),
      "image",
      "misc",
    );

    await agent
      .post("/api/uploads?folder=../../other")
      .attach("files", jpeg(3), {
        filename: "a.jpg",
        contentType: "image/jpeg",
      })
      .expect(400);
  });

  it("flags CMYK JPEGs so the dashboard can warn", async () => {
    const res = await agent
      .post("/api/uploads?folder=books")
      .attach("files", jpeg(4), {
        filename: "print.jpg",
        contentType: "image/jpeg",
      })
      .expect(201);
    expect(res.body.media[0].cmyk).toBe(true);
  });

  it("rejects a request without files", async () => {
    const res = await agent.post("/api/uploads").expect(400);
    expect(res.body.message).toContain("No files");
  });

  it("rejects unsupported file types before uploading anything", async () => {
    const res = await agent
      .post("/api/uploads")
      .attach("files", Buffer.from("<svg/>"), {
        filename: "x.svg",
        contentType: "image/svg+xml",
      })
      .expect(400);
    expect(res.body.message).toContain("Unsupported file type");
    expect(uploadBuffer).not.toHaveBeenCalled();
  });

  it("rejects files whose content does not match the declared type", async () => {
    // ملف نصي أو صفحة HTML باسم صورة أو فيديو: النوع المعلن مزيّف
    const disguised = [
      [Buffer.from("<script>alert(1)</script>"), "photo.jpg", "image/jpeg"],
      [Buffer.from("just some text"), "reel.mp4", "video/mp4"],
      [jpeg(3), "cover.png", "image/png"], // JPEG حقيقي لكن باسم PNG
    ] as const;
    for (const [content, filename, contentType] of disguised) {
      const res = await agent
        .post("/api/uploads")
        .attach("files", content, { filename, contentType })
        .expect(400);
      expect(res.body.message).toBe(
        `File content does not match its type (${contentType}): ${filename}`,
      );
    }
    expect(uploadBuffer).not.toHaveBeenCalled();
  });

  it("uploads nothing when one file in the batch is fake", async () => {
    await agent
      .post("/api/uploads")
      .attach("files", jpeg(3), {
        filename: "real.jpg",
        contentType: "image/jpeg",
      })
      .attach("files", Buffer.from("fake"), {
        filename: "fake.jpg",
        contentType: "image/jpeg",
      })
      .expect(400);
    expect(uploadBuffer).not.toHaveBeenCalled();
  });

  it("rejects images larger than 10MB", async () => {
    const big = Buffer.alloc(10 * 1024 * 1024 + 1);
    const res = await agent
      .post("/api/uploads")
      .attach("files", big, { filename: "huge.jpg", contentType: "image/jpeg" })
      .expect(413);
    expect(res.body.message).toContain("huge.jpg");
    expect(uploadBuffer).not.toHaveBeenCalled();
  });

  it("accepts an image of exactly 10MB", async () => {
    // الحد نفسه مسموح: 10MB بالضبط تمر، و10MB + 1 بايت تُرفض (الاختبار السابق)
    const exact = Buffer.alloc(10 * 1024 * 1024);
    jpeg(3).copy(exact);
    await agent
      .post("/api/uploads")
      .attach("files", exact, {
        filename: "limit.jpg",
        contentType: "image/jpeg",
      })
      .expect(201);
    expect(uploadBuffer).toHaveBeenCalledOnce();
  });

  it("returns a server error when Cloudinary fails", async () => {
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});
    vi.mocked(uploadBuffer).mockRejectedValue(new Error("Cloudinary timeout"));
    const res = await agent
      .post("/api/uploads")
      .attach("files", jpeg(3), {
        filename: "a.jpg",
        contentType: "image/jpeg",
      })
      .expect(500);
    expect(res.body).toHaveProperty("message");
    // التفاصيل في سجل الخادم (وعلى الموقع الحقيقي يرى الزائر "Server error" فقط)
    expect(consoleError).toHaveBeenCalled();
    consoleError.mockRestore();
  });

  it("rejects more than 20 files in one request", async () => {
    let req = agent.post("/api/uploads");
    for (let i = 0; i < 21; i++)
      req = req.attach("files", jpeg(3), {
        filename: `${i}.jpg`,
        contentType: "image/jpeg",
      });
    const res = await req.expect(400);
    expect(res.body.message).toBe("Too many files");
    expect(uploadBuffer).not.toHaveBeenCalled();
  });

  it("deletes only files inside the site folder", async () => {
    vi.mocked(deleteMedia).mockResolvedValue(true);
    await agent
      .delete("/api/uploads")
      .send({ publicId: "someone-else/photo" })
      .expect(403);
    expect(deleteMedia).not.toHaveBeenCalled();

    await agent
      .delete("/api/uploads")
      .send({ publicId: "book-portfolio/books/x", resourceType: "video" })
      .expect(204);
    expect(deleteMedia).toHaveBeenCalledWith("book-portfolio/books/x", "video");
  });

  it("does not treat a folder with a similar name as the site folder", async () => {
    // book-portfolio-old يبدأ بنفس الحروف لكنه مجلد آخر: الشرطة / بعد الاسم هي ما يفصل بينهما
    for (const publicId of ["book-portfolio-old/x", "book-portfolio"]) {
      await agent.delete("/api/uploads").send({ publicId }).expect(403);
    }
    expect(deleteMedia).not.toHaveBeenCalled();
  });

  it("rejects a malformed delete request", async () => {
    for (const body of [
      {},
      { publicId: "" },
      { publicId: "book-portfolio/x", resourceType: "pdf" },
    ]) {
      await agent.delete("/api/uploads").send(body).expect(400);
    }
    expect(deleteMedia).not.toHaveBeenCalled();
  });

  it("returns 404 when the file is not on Cloudinary", async () => {
    vi.mocked(deleteMedia).mockResolvedValue(false);
    await agent
      .delete("/api/uploads")
      .send({ publicId: "book-portfolio/missing" })
      .expect(404);
  });
});
