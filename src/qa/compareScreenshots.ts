import fs from "fs-extra";
import { PNG } from "pngjs";
import pixelmatch from "pixelmatch";

export interface ScreenshotComparison {
  width: number;
  height: number;
  differentPixels: number;
  diffRatio: number;
}

export async function compareScreenshots(sourcePng: string, convertedPng: string, diffPng: string): Promise<ScreenshotComparison> {
  const source = PNG.sync.read(await fs.readFile(sourcePng));
  const converted = PNG.sync.read(await fs.readFile(convertedPng));
  const width = Math.min(source.width, converted.width);
  const height = Math.min(source.height, converted.height);
  const sourceCrop = new PNG({ width, height });
  const convertedCrop = new PNG({ width, height });
  PNG.bitblt(source, sourceCrop, 0, 0, width, height, 0, 0);
  PNG.bitblt(converted, convertedCrop, 0, 0, width, height, 0, 0);
  const diff = new PNG({ width, height });
  const differentPixels = pixelmatch(sourceCrop.data, convertedCrop.data, diff.data, width, height, { threshold: 0.18 });
  await fs.writeFile(diffPng, PNG.sync.write(diff));
  return { width, height, differentPixels, diffRatio: differentPixels / (width * height) };
}
