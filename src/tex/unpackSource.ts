import path from "node:path";
import fs from "fs-extra";
import { promises as nodeFs } from "node:fs";
import * as tar from "tar";
import yauzl from "yauzl";
import zlib from "node:zlib";
import { promisify } from "node:util";

const gunzip = promisify(zlib.gunzip);

async function isTar(filePath: string): Promise<boolean> {
  const file = await nodeFs.open(filePath, "r");
  try {
    const buffer = Buffer.alloc(262);
    await file.read(buffer, 0, buffer.length, 0);
    return buffer.toString("utf8", 257, 262) === "ustar";
  } finally {
    await file.close();
  }
}

async function isGzip(filePath: string): Promise<boolean> {
  const file = await nodeFs.open(filePath, "r");
  try {
    const buffer = Buffer.alloc(2);
    await file.read(buffer, 0, 2, 0);
    return buffer[0] === 0x1f && buffer[1] === 0x8b;
  } finally {
    await file.close();
  }
}

async function isZip(filePath: string): Promise<boolean> {
  const file = await nodeFs.open(filePath, "r");
  try {
    const buffer = Buffer.alloc(4);
    await file.read(buffer, 0, 4, 0);
    return buffer[0] === 0x50 && buffer[1] === 0x4b;
  } finally {
    await file.close();
  }
}

async function extractZip(filePath: string, outDir: string): Promise<void> {
  await new Promise<void>((resolve, reject) => {
    yauzl.open(filePath, { lazyEntries: true }, (openError: Error | null, zip?: yauzl.ZipFile) => {
      if (openError || !zip) return reject(openError);
      zip.readEntry();
      zip.on("entry", (entry: yauzl.Entry) => {
        const outputPath = path.resolve(outDir, entry.fileName);
        if (!outputPath.startsWith(path.resolve(outDir))) {
          zip.close();
          return reject(new Error(`Unsafe zip path: ${entry.fileName}`));
        }
        if (/\/$/.test(entry.fileName)) {
          fs.ensureDir(outputPath).then(() => zip.readEntry(), reject);
          return;
        }
        zip.openReadStream(entry, (streamError: Error | null, stream?: NodeJS.ReadableStream) => {
          if (streamError || !stream) return reject(streamError);
          fs.ensureDir(path.dirname(outputPath))
            .then(() => new Promise<void>((streamResolve, streamReject) => {
              stream.pipe(fs.createWriteStream(outputPath));
              stream.on("end", streamResolve);
              stream.on("error", streamReject);
            }))
            .then(() => zip.readEntry(), reject);
        });
      });
      zip.on("end", resolve);
      zip.on("error", reject);
    });
  });
}

export async function unpackSourceArchive(sourcePath: string, outDir: string): Promise<string> {
  await fs.emptyDir(outDir);

  if (await isZip(sourcePath)) {
    await extractZip(sourcePath, outDir);
    return outDir;
  }

  if (await isTar(sourcePath)) {
    await tar.x({ file: sourcePath, cwd: outDir, strict: true });
    return outDir;
  }

  if (await isGzip(sourcePath)) {
    const inflated = await gunzip(await fs.readFile(sourcePath));
    const tarPath = path.join(outDir, "source.tar");
    await fs.writeFile(tarPath, inflated);
    if (await isTar(tarPath)) {
      await tar.x({ file: tarPath, cwd: outDir, strict: true });
      await fs.remove(tarPath);
      return outDir;
    }
    await fs.writeFile(path.join(outDir, "main.tex"), inflated);
    return outDir;
  }

  const asText = await fs.readFile(sourcePath, "utf8");
  await fs.writeFile(path.join(outDir, "main.tex"), asText);
  return outDir;
}
