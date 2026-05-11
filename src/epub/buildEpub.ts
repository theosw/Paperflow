import path from "node:path";
import { createRequire } from "node:module";
import fs from "fs-extra";
import AdmZip from "adm-zip";
import { load } from "cheerio";
import type { Content, Options } from "epub-gen-memory";
import type { ConversionReport, PaperDocument } from "../types.js";
import { splitChapters } from "../transform/splitChapters.js";
import { kindleCss } from "../transform/kindleCss.js";

const require = createRequire(import.meta.url);
const epub = require("epub-gen-memory").default as (options: Options, content: Content) => Promise<Buffer>;

interface TocEntry {
  title: string;
  href: string;
  children: TocEntry[];
}

function fileUrlForAssets(assetsDir: string, html: string): string {
  const assetsRoot = assetsDir.replace(/\\/g, "/");
  const prefix = `file:///${assetsRoot.replace(/^([A-Za-z]):/, "$1:")}/`;
  return html.replaceAll('src="assets/', `src="${prefix}`);
}

function escapeXml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

function chapterFilesFromOpf(opf: string): string[] {
  return [...opf.matchAll(/<item[^>]+href="([^"]+\.xhtml)"[^>]+media-type="application\/xhtml\+xml"/g)]
    .map((match) => match[1])
    .filter((href) => href !== "toc.xhtml");
}

function headingText($: ReturnType<typeof load>, element: any): string {
  return $(element).text().replace(/\s+/g, " ").trim();
}

function headingHref($: ReturnType<typeof load>, element: any, fileName: string): string {
  const heading = $(element);
  const id = heading.attr("id") ?? heading.closest("section").attr("id");
  return id ? `${fileName}#${id}` : fileName;
}

function buildTocEntries(paper: PaperDocument, chapterFiles: string[]): TocEntry[] {
  const root: TocEntry = {
    title: paper.title,
    href: chapterFiles[0] ?? "0_Front-Matter.xhtml",
    children: []
  };

  for (const [index, section] of paper.sections.entries()) {
    const fileName = chapterFiles[index + 1];
    if (!fileName) continue;
    const sectionEntry: TocEntry = {
      title: section.title,
      href: fileName,
      children: []
    };
    const stack: Array<{ level: number; entry: TocEntry }> = [{ level: 2, entry: sectionEntry }];
    const $ = load(section.html);
    $("h3, h4").each((_, element) => {
      const title = headingText($, element);
      if (!title) return;
      const level = Number(element.tagName.replace("h", ""));
      const entry: TocEntry = { title, href: headingHref($, element, fileName), children: [] };
      while (stack.length > 1 && stack[stack.length - 1].level >= level) stack.pop();
      stack[stack.length - 1].entry.children.push(entry);
      stack.push({ level, entry });
    });
    root.children.push(sectionEntry);
  }

  return [root];
}

function renderTocList(entries: TocEntry[]): string {
  const items = entries.map((entry) => {
    const children = entry.children.length ? renderTocList(entry.children) : "";
    return `<li><a href="${escapeXml(entry.href)}">${escapeXml(entry.title)}</a>${children}</li>`;
  }).join("");
  return `<ol>${items}</ol>`;
}

function renderTocXhtml(paper: PaperDocument, entries: TocEntry[]): string {
  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" xml:lang="en" lang="en">
<head>
  <title>${escapeXml(paper.title)}</title>
  <meta charset="UTF-8" />
  <link rel="stylesheet" type="text/css" href="style.css" />
</head>
<body>
  <h1 class="h1">Table of Contents</h1>
  <nav id="toc" epub:type="toc">
    ${renderTocList(entries)}
  </nav>
</body>
</html>`;
}

function renderNcxEntries(entries: TocEntry[], state: { order: number }, depth = 0): string {
  return entries.map((entry, index) => {
    const id = `paperflow_nav_${depth}_${index}_${state.order}`;
    const playOrder = state.order++;
    const children = entry.children.length ? renderNcxEntries(entry.children, state, depth + 1) : "";
    return `<navPoint id="${id}" playOrder="${playOrder}" class="chapter">
  <navLabel><text>${escapeXml(entry.title)}</text></navLabel>
  <content src="${escapeXml(entry.href)}"/>
  ${children}
</navPoint>`;
  }).join("\n");
}

function renderTocNcx(paper: PaperDocument, entries: TocEntry[]): string {
  const state = { order: 1 };
  return `<?xml version="1.0" encoding="UTF-8"?>
<ncx xmlns="http://www.daisy.org/z3986/2005/ncx/" version="2005-1">
  <head>
    <meta name="dtb:uid" content="paperflow-${escapeXml(paper.title)}" />
    <meta name="dtb:generator" content="paperflow"/>
    <meta name="dtb:depth" content="3"/>
    <meta name="dtb:totalPageCount" content="0"/>
    <meta name="dtb:maxPageNumber" content="0"/>
  </head>
  <docTitle><text>${escapeXml(paper.title)}</text></docTitle>
  <docAuthor><text>${escapeXml(paper.authors.join(", ") || "arXiv")}</text></docAuthor>
  <navMap>
    ${renderNcxEntries(entries, state)}
  </navMap>
</ncx>`;
}

function patchInternalLinks(zip: AdmZip): void {
  const entries = zip.getEntries().map((entry) => entry.entryName);
  const xhtmlFiles = entries.filter((entry) => entry.startsWith("OEBPS/") && entry.endsWith(".xhtml"));
  const idToFile = new Map<string, string>();

  for (const file of xhtmlFiles) {
    const content = zip.readAsText(file);
    for (const match of content.matchAll(/\sid="([^"]+)"/g)) {
      if (!idToFile.has(match[1])) idToFile.set(match[1], file);
    }
  }

  for (const file of xhtmlFiles) {
    const content = zip.readAsText(file);
    const base = file.replace(/[^/]+$/, "");
    const patched = content.replace(/href="#([^"]+)"/g, (full, fragment: string) => {
      const targetFile = idToFile.get(fragment);
      if (!targetFile || targetFile === file) return full;
      const relativeTarget = targetFile.startsWith(base) ? targetFile.slice(base.length) : targetFile.replace(/^OEBPS\//, "");
      return `href="${relativeTarget}#${fragment}"`;
    });
    if (patched !== content) zip.updateFile(file, Buffer.from(patched, "utf8"));
  }
}

function patchNestedToc(outFile: string, paper: PaperDocument): void {
  const zip = new AdmZip(outFile);
  const opf = zip.readAsText("OEBPS/content.opf");
  const chapterFiles = chapterFilesFromOpf(opf);
  const entries = buildTocEntries(paper, chapterFiles);
  zip.updateFile("OEBPS/toc.xhtml", Buffer.from(renderTocXhtml(paper, entries), "utf8"));
  zip.updateFile("OEBPS/toc.ncx", Buffer.from(renderTocNcx(paper, entries), "utf8"));
  patchInternalLinks(zip);
  zip.writeZip(outFile);
}

export async function buildEpub(paper: PaperDocument, outFile: string, _report: ConversionReport, assetsDir: string = path.join(path.dirname(outFile), "debug", "assets")): Promise<void> {
  const content: Content = splitChapters(paper).map((chapter) => ({
    title: chapter.title,
    content: fileUrlForAssets(assetsDir, chapter.content)
  }));

  const options: Options = {
    title: paper.title,
    author: paper.authors.length ? paper.authors.join(", ") : "arXiv",
    publisher: "Paperflow",
    css: kindleCss,
    prependChapterTitles: false,
    numberChaptersInTOC: false
  };

  const buffer = await epub(options, content);

  await fs.ensureDir(path.dirname(outFile));
  await fs.writeFile(outFile, buffer);
  patchNestedToc(outFile, paper);
}
