import sharp from "sharp";
import { describe, expect, it } from "vitest";
import { normalizeRasterImage } from "../transform/rewriteUrls.js";

describe("image normalization", () => {
  it("downscales and flattens oversized PNG assets for Kindle", async () => {
    const source = await sharp({
      create: {
        width: 2400,
        height: 1200,
        channels: 4,
        background: { r: 255, g: 0, b: 0, alpha: 0.5 }
      }
    }).png().toBuffer();

    const normalized = await normalizeRasterImage(source, "image/png");
    const metadata = await sharp(normalized).metadata();
    expect(metadata.width).toBe(1400);
    expect(metadata.hasAlpha).toBe(false);
    expect(metadata.format).toBe("png");
    expect(metadata.density).toBe(72);
  });
});
