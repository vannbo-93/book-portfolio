import { describe, expect, it } from "vitest";
import { resized, sized, srcSet, videoPoster, videoSized } from "./image";

const cloud =
  "https://res.cloudinary.com/demo/image/upload/v1/book-portfolio/cover.jpg";
const video =
  "https://res.cloudinary.com/demo/video/upload/v1/book-portfolio/reel.mov";

describe("image helpers", () => {
  it("asks Cloudinary for the right width and format", () => {
    expect(sized(cloud, 900)).toBe(
      "https://res.cloudinary.com/demo/image/upload/f_auto,q_auto,c_limit,w_900/v1/book-portfolio/cover.jpg",
    );
  });

  it("leaves other links unchanged", () => {
    expect(sized("/local.png", 900)).toBe("/local.png");
    expect(srcSet("/local.png", [200, 400])).toBeUndefined();
  });

  it("resizes Unsplash images with their own parameters", () => {
    expect(
      sized("https://images.unsplash.com/photo?w=2000&h=3000&q=80", 600),
    ).toBe("https://images.unsplash.com/photo?w=600&q=80");
  });

  it("changes the width of an already sized image instead of adding a second transform", () => {
    expect(resized(sized(cloud, 900), 300)).toBe(sized(cloud, 300));
  });

  it("builds a srcset with every width", () => {
    expect(srcSet(cloud, [200, 400])).toBe(
      `${sized(cloud, 200)} 200w, ${sized(cloud, 400)} 400w`,
    );
  });

  it("converts videos to a light MP4 and makes a poster", () => {
    expect(videoSized(video, 720)).toBe(
      "https://res.cloudinary.com/demo/video/upload/q_auto,vc_auto,c_limit,w_720/v1/book-portfolio/reel.mp4",
    );
    expect(videoPoster(video, 720)).toBe(
      "https://res.cloudinary.com/demo/video/upload/so_0,f_auto,q_auto,c_limit,w_720/v1/book-portfolio/reel.jpg",
    );
    expect(videoPoster("/clip.mp4", 720)).toBeUndefined();
  });
});
