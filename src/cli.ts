#!/usr/bin/env node
import path from "node:path";
import { Command } from "commander";
import fs from "fs-extra";
import AdmZip from "adm-zip";
import { fetchHtml } from "./fetch/fetchHtml.js";
import { extractPaper } from "./parse/extractPaper.js";
import { validateArxivHtmlUrl } from "./parse/url.js";
import { downloadAndRewriteImages } from "./transform/rewriteUrls.js";
import { renderMathFallbacks } from "./transform/renderMathFallbacks.js";
import { renderLargeTableFallbacks, unwrapEquationTables } from "./transform/renderTableFallbacks.js";
import { buildReport } from "./report/buildReport.js";
import { buildEpub } from "./epub/buildEpub.js";
import { renderUrlOrFile } from "./qa/renderWithPlaywright.js";
import { compareScreenshots } from "./qa/compareScreenshots.js";
import { runLlmQa } from "./qa/llmQa.js";
import { prepareArxivSource } from "./tex/sourcePipeline.js";
import { convertTexWithLatexml } from "./tex/convertLatexml.js";
import { arxivHtmlUrlFromId } from "./tex/arxivId.js";

const program = new Command();

function defaultOut(input?: string): string {
  return input ? path.resolve(input) : path.resolve("output", "paperflow.epub");
}

function timestampRunId(date = new Date()): string {
  const pad = (value: number) => String(value).padStart(2, "0");
  return [
    date.getFullYear(),
    pad(date.getMonth() + 1),
    pad(date.getDate())
  ].join("") + "-" + [
    pad(date.getHours()),
    pad(date.getMinutes()),
    pad(date.getSeconds())
  ].join("");
}

function versionedOutFile(outFile: string, runId: string): string {
  const parsed = path.parse(outFile);
  return path.join(parsed.dir, `${parsed.name}-${runId}${parsed.ext || ".epub"}`);
}

async function convertHtmlToEpub(url: string, sourceHtml: string, outFile: string, debugDir: string, assetsDir: string) {
  await fs.writeFile(path.join(debugDir, "source.html"), sourceHtml, "utf8");

  let paper = extractPaper(sourceHtml, url);
  const $ = (await import("cheerio")).load(paper.cleanedHtml);
  const assets = await downloadAndRewriteImages($, url, assetsDir);
  const mathFallbacks = await renderMathFallbacks($, assetsDir);
  const unwrappedEquationTables = unwrapEquationTables($);
  const tableFallbacks = await renderLargeTableFallbacks($, assetsDir);
  paper.cleanedHtml = $.html();
  paper.sections = (await import("./parse/extractSections.js")).extractSections($);
  paper.warnings = paper.warnings.concat(
    mathFallbacks.rendered > 0 ? [`Rendered ${mathFallbacks.rendered} math expressions as Kindle-safe PNG fallbacks.`] : [],
    unwrappedEquationTables > 0 ? [`Unwrapped ${unwrappedEquationTables} equation layout tables for Kindle compatibility.`] : [],
    tableFallbacks.rendered > 0 ? [`Rendered ${tableFallbacks.rendered} large tables as Kindle-safe PNG fallbacks.`] : [],
    mathFallbacks.failed.length > 0 ? ["Some math expressions could not be rendered as image fallbacks."] : []
  );
  paper.possibleMathFailures = paper.possibleMathFailures.concat(mathFallbacks.failed);
  const report = buildReport(paper, assets);

  await fs.writeFile(path.join(debugDir, "cleaned.html"), paper.cleanedHtml, "utf8");
  await fs.writeJson(path.join(debugDir, "report.json"), report, { spaces: 2 });
  await buildEpub(paper, outFile, report, assetsDir);
}

async function convert(url: string, opts: { out?: string }) {
  const normalizedUrl = validateArxivHtmlUrl(url).href;
  const outFile = defaultOut(opts.out);
  const runId = timestampRunId();
  const versionedFile = versionedOutFile(outFile, runId);
  const outputRoot = path.dirname(outFile);
  const stem = path.parse(outFile).name || "paperflow";
  const debugRoot = path.join(outputRoot, "debug");
  const debugDir = path.join(debugRoot, `${stem}-${runId}`);
  const assetsDir = path.join(debugDir, "assets");
  await fs.ensureDir(debugDir);

  const sourceHtml = await fetchHtml(normalizedUrl);
  await convertHtmlToEpub(normalizedUrl, sourceHtml, versionedFile, debugDir, assetsDir);
  await fs.copyFile(versionedFile, outFile);
  await Promise.all([
    fs.remove(path.join(debugRoot, "source.html")),
    fs.remove(path.join(debugRoot, "cleaned.html")),
    fs.remove(path.join(debugRoot, "report.json")),
    fs.remove(path.join(debugRoot, "assets")),
    fs.remove(path.join(debugRoot, "qa-source.png")),
    fs.remove(path.join(debugRoot, "qa-converted.png")),
    fs.remove(path.join(debugRoot, "qa-diff.png")),
    fs.remove(path.join(debugRoot, "qa-report.json"))
  ]);
  await fs.copy(debugDir, debugRoot);

  console.log(`Generated ${outFile}`);
  console.log(`Versioned EPUB ${versionedFile}`);
  console.log(`Debug output ${debugDir}`);
  console.log(`Latest debug ${debugRoot}`);
}

async function convertSource(input: string, opts: { out?: string }) {
  const outFile = defaultOut(opts.out);
  const runId = timestampRunId();
  const versionedFile = versionedOutFile(outFile, runId);
  const outputRoot = path.dirname(outFile);
  const stem = path.parse(outFile).name || "paperflow";
  const debugRoot = path.join(outputRoot, "debug");
  const debugDir = path.join(debugRoot, `${stem}-${runId}`);
  const assetsDir = path.join(debugDir, "assets");
  await fs.ensureDir(debugDir);

  const prepared = await prepareArxivSource(input, debugDir);
  await fs.writeJson(path.join(debugDir, "source-pipeline.json"), prepared, { spaces: 2 });
  const converted = await convertTexWithLatexml(prepared.mainTexPath, path.join(debugDir, "source-tex", "latexml"));
  const source = {
    ...prepared,
    html: await fs.readFile(converted.htmlPath, "utf8"),
    latexmlHtmlPath: converted.htmlPath
  };
  const sourceUrl = arxivHtmlUrlFromId(input);
  await fs.writeJson(path.join(debugDir, "source-pipeline.json"), {
    sourceArchive: source.sourceArchive,
    sourceDir: source.sourceDir,
    mainTexPath: source.mainTexPath,
    latexmlHtmlPath: source.latexmlHtmlPath
  }, { spaces: 2 });
  await convertHtmlToEpub(sourceUrl, source.html, versionedFile, debugDir, assetsDir);
  await fs.copyFile(versionedFile, outFile);
  await Promise.all([
    fs.remove(path.join(debugRoot, "source.html")),
    fs.remove(path.join(debugRoot, "cleaned.html")),
    fs.remove(path.join(debugRoot, "report.json")),
    fs.remove(path.join(debugRoot, "source-pipeline.json")),
    fs.remove(path.join(debugRoot, "source-tex")),
    fs.remove(path.join(debugRoot, "assets")),
    fs.remove(path.join(debugRoot, "qa-source.png")),
    fs.remove(path.join(debugRoot, "qa-converted.png")),
    fs.remove(path.join(debugRoot, "qa-diff.png")),
    fs.remove(path.join(debugRoot, "qa-report.json"))
  ]);
  await fs.copy(debugDir, debugRoot);

  console.log(`Generated ${outFile}`);
  console.log(`Versioned EPUB ${versionedFile}`);
  console.log(`Debug output ${debugDir}`);
  console.log(`Latest debug ${debugRoot}`);
}

async function inspect(url: string) {
  const html = await fetchHtml(url);
  const paper = extractPaper(html, url);
  const report = buildReport(paper);
  console.log(JSON.stringify(report, null, 2));
}

async function validate(file: string) {
  const zip = new AdmZip(file);
  const entries = zip.getEntries().map((entry) => entry.entryName);
  const required = ["mimetype", "META-INF/container.xml"];
  const missing = required.filter((entry) => !entries.includes(entry));
  const hasOpf = entries.some((entry) => entry.endsWith(".opf"));
  const result = {
    file: path.resolve(file),
    ok: missing.length === 0 && hasOpf,
    missing,
    hasOpf,
    entries: entries.length
  };
  console.log(JSON.stringify(result, null, 2));
  if (!result.ok) process.exitCode = 1;
}

async function qa(url: string, converted: string, opts: { llm?: boolean }) {
  validateArxivHtmlUrl(url);
  const debugDir = path.resolve("output", "debug");
  await fs.ensureDir(debugDir);
  const sourcePng = path.join(debugDir, "qa-source.png");
  const convertedPng = path.join(debugDir, "qa-converted.png");
  const diffPng = path.join(debugDir, "qa-diff.png");
  const target = converted.endsWith(".epub") ? path.join(debugDir, "cleaned.html") : converted;

  await renderUrlOrFile(url, sourcePng);
  await renderUrlOrFile(target, convertedPng);
  const comparison = await compareScreenshots(sourcePng, convertedPng, diffPng);
  const metadataPath = path.join(debugDir, "report.json");
  const metadata = await fs.pathExists(metadataPath) ? await fs.readJson(metadataPath) : {};
  const llm = opts.llm ? await runLlmQa(sourcePng, convertedPng, metadata) : null;
  const report = {
    sourceUrl: url,
    converted,
    screenshots: { source: sourcePng, converted: convertedPng, diff: diffPng },
    comparison,
    heuristics: {
      hugeLayoutShift: comparison.diffRatio > 0.45,
      brokenImages: metadata.brokenImages ?? [],
      lostReferences: typeof metadata.numberOfReferences === "number" && metadata.numberOfReferences === 0,
      possibleMathFailures: metadata.possibleMathFailures ?? []
    },
    llm
  };
  await fs.writeJson(path.join(debugDir, "qa-report.json"), report, { spaces: 2 });
  console.log(JSON.stringify(report, null, 2));
}

program
  .name("paperflow")
  .description("Convert semantic arXiv HTML papers into reflowable EPUBs.")
  .version("0.1.0");

program.command("convert")
  .argument("<html-url>")
  .requiredOption("--out <file.epub>")
  .action((url, opts) => convert(url, opts).catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  }));

program.command("convert-source")
  .argument("<arxiv-url-or-id>")
  .requiredOption("--out <file.epub>")
  .description("Prototype: download arXiv TeX source, convert with LaTeXML, then build EPUB.")
  .action((input, opts) => convertSource(input, opts).catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  }));

program.command("inspect")
  .argument("<html-url>")
  .action((url) => inspect(url).catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  }));

program.command("validate")
  .argument("<file.epub>")
  .action((file) => validate(file).catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  }));

program.command("qa")
  .argument("<html-url>")
  .argument("<cleaned-html-or-epub>")
  .option("--llm", "Run optional OpenAI vision QA when OPENAI_API_KEY is available.")
  .action((url, converted, opts) => qa(url, converted, opts).catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  }));

program.parse();
