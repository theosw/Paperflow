import path from "node:path";
import fs from "fs-extra";
import mime from "mime-types";
import sharp from "sharp";
import type * as cheerio from "cheerio";
import type { Asset } from "../types.js";

const imageAttrs = ["src", "data-src"];

export function absolutizeUrl(value: string, sourceUrl: string): string {
  return new URL(value, sourceUrl).href;
}

function extFromContentType(contentType: string, fallbackUrl: string): string {
  const fromMime = mime.extension(contentType.split(";")[0].trim());
  if (fromMime) return `.${fromMime}`;
  const ext = path.extname(new URL(fallbackUrl).pathname);
  return ext || ".bin";
}

export async function normalizeRasterImage(bytes: Buffer, contentType: string): Promise<Buffer> {
  const type = contentType.split(";")[0].trim().toLowerCase();
  if (!["image/png", "image/jpeg", "image/jpg", "image/webp"].includes(type)) return bytes;

  const image = sharp(bytes, { animated: false });
  const metadata = await image.metadata();
  const width = metadata.width ?? 0;
  const resize = width > 1400 ? { width: 1400, withoutEnlargement: true } : undefined;

  return await image
    .rotate()
    .resize(resize)
    .flatten({ background: "#ffffff" })
    .withMetadata({ density: 72 })
    .png({ compressionLevel: 9, adaptiveFiltering: true })
    .toBuffer();
}

export function rewriteLinks($: cheerio.CheerioAPI, sourceUrl: string): number {
  let preserved = 0;
  $("a[href]").each((_, element) => {
    const node = $(element);
    const href = node.attr("href");
    if (!href) return;
    if (href.startsWith("#")) {
      preserved += 1;
      return;
    }
    try {
      node.attr("href", absolutizeUrl(href, sourceUrl));
    } catch {
      node.removeAttr("href");
    }
  });
  return preserved;
}

export async function downloadAndRewriteImages($: cheerio.CheerioAPI, sourceUrl: string, assetsDir: string): Promise<Asset[]> {
  await fs.ensureDir(assetsDir);
  const assets: Asset[] = [];
  const seen = new Map<string, Asset>();

  for (const element of $("img").toArray()) {
    const node = $(element);
    const srcAttr = imageAttrs.find((attr) => node.attr(attr));
    const src = srcAttr ? node.attr(srcAttr) : undefined;
    if (!src || src.startsWith("data:")) continue;

    let absoluteUrl: string;
    try {
      absoluteUrl = absolutizeUrl(src, sourceUrl);
    } catch {
      continue;
    }

    let asset = seen.get(absoluteUrl);
    if (!asset) {
      const index = seen.size + 1;
      try {
        const response = await fetch(absoluteUrl);
        if (!response.ok) throw new Error(`${response.status} ${response.statusText}`);
        let contentType = response.headers.get("content-type") ?? "application/octet-stream";
        let bytes = Buffer.from(await response.arrayBuffer());
        const normalized = await normalizeRasterImage(bytes, contentType);
        if (normalized !== bytes) {
          bytes = Buffer.from(normalized);
          contentType = "image/png";
        }
        const ext = extFromContentType(contentType, absoluteUrl);
        const fileName = `image-${String(index).padStart(4, "0")}${ext}`;
        const localPath = path.join(assetsDir, fileName);
        await fs.writeFile(localPath, bytes);
        asset = {
          originalUrl: src,
          absoluteUrl,
          localPath,
          epubPath: `assets/${fileName}`,
          mediaType: contentType.split(";")[0],
          ok: true
        };
      } catch (error) {
        asset = {
          originalUrl: src,
          absoluteUrl,
          localPath: "",
          epubPath: "",
          mediaType: "",
          ok: false,
          error: error instanceof Error ? error.message : String(error)
        };
      }
      seen.set(absoluteUrl, asset);
      assets.push(asset);
    }

    if (asset.ok) {
      node.attr("src", asset.epubPath);
      node.removeAttr("data-src");
    }
  }

  return assets;
}
