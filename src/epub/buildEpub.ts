import path from "node:path";
import { createRequire } from "node:module";
import fs from "fs-extra";
import type { Content, Options } from "epub-gen-memory";
import type { ConversionReport, PaperDocument } from "../types.js";
import { splitChapters } from "../transform/splitChapters.js";
import { kindleCss } from "../transform/kindleCss.js";

const require = createRequire(import.meta.url);
const epub = require("epub-gen-memory").default as (options: Options, content: Content) => Promise<Buffer>;

function fileUrlForAssets(outFile: string, html: string): string {
  const assetsRoot = path.join(path.dirname(outFile), "debug", "assets").replace(/\\/g, "/");
  const prefix = `file:///${assetsRoot.replace(/^([A-Za-z]):/, "$1:")}/`;
  return html.replaceAll('src="assets/', `src="${prefix}`);
}

export async function buildEpub(paper: PaperDocument, outFile: string, _report: ConversionReport): Promise<void> {
  const content: Content = splitChapters(paper).map((chapter) => ({
    title: chapter.title,
    content: fileUrlForAssets(outFile, chapter.content)
  }));

  const options: Options = {
    title: paper.title,
    author: paper.authors.length ? paper.authors.join(", ") : "arXiv",
    publisher: "Paperflow",
    css: kindleCss,
    prependChapterTitles: false
  };

  const buffer = await epub(options, content);

  await fs.ensureDir(path.dirname(outFile));
  await fs.writeFile(outFile, buffer);
}
