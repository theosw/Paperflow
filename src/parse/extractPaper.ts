import { load } from "cheerio";
import type { PaperDocument } from "../types.js";
import { cleanHtml } from "../transform/cleanHtml.js";
import { extractFigures } from "./extractFigures.js";
import { extractMath } from "./extractMath.js";
import { extractReferences } from "./extractReferences.js";
import { extractSections } from "./extractSections.js";

function firstText($: ReturnType<typeof load>, selectors: string[]): string {
  for (const selector of selectors) {
    const text = $(selector).first().text().replace(/\s+/g, " ").trim();
    if (text) return text;
  }
  return "";
}

export function extractPaper(sourceHtml: string, sourceUrl: string): PaperDocument {
  const clean = cleanHtml(sourceHtml, sourceUrl);
  const $ = load(clean.html);
  const title = firstText($, [".ltx_title", "h1", "title"]) || "Untitled arXiv Paper";
  const authors = $(".ltx_personname, .ltx_creator .ltx_personname, meta[name='citation_author']")
    .map((_, element) => $(element).attr("content") ?? $(element).text().replace(/\s+/g, " ").trim())
    .get()
    .filter(Boolean);
  const abstract = firstText($, [".ltx_abstract", "section[role='doc-abstract']", "#abstract"]);
  const figures = extractFigures($);
  const math = extractMath($);
  const references = extractReferences($);
  const sections = extractSections($);
  const possibleMathFailures = math.filter((item) => item.unsafe).map((item, index) => item.id ?? `complex-html-math-${index + 1}`);
  const warnings = possibleMathFailures.length
    ? ["Some equations are HTML/CSS math and may not render consistently in EPUB readers."]
    : [];

  return {
    sourceUrl,
    title,
    authors: [...new Set(authors)],
    abstract: abstract || undefined,
    cleanedHtml: $.html(),
    sections,
    figures,
    math,
    references,
    internalLinksPreserved: clean.internalLinksPreserved,
    warnings,
    possibleMathFailures
  };
}
