import { describe, expect, it } from "vitest";
import { load } from "cheerio";
import { absolutizeUrl, rewriteLinks } from "../transform/rewriteUrls.js";
import { extractFigures } from "../parse/extractFigures.js";
import { extractMath } from "../parse/extractMath.js";
import { extractSections } from "../parse/extractSections.js";
import { extractPaper } from "../parse/extractPaper.js";
import { buildReport } from "../report/buildReport.js";
import { cleanHtml } from "../transform/cleanHtml.js";

const sourceUrl = "https://arxiv.org/html/2501.12948v1";

describe("transforms", () => {
  it("rewrites relative URLs", () => {
    expect(absolutizeUrl("../html/assets/x.png", sourceUrl)).toBe("https://arxiv.org/html/assets/x.png");
    const $ = load(`<a href="#s1">local</a><a href="/abs/2501.12948">abs</a>`);
    expect(rewriteLinks($, sourceUrl)).toBe(1);
    expect($("a").eq(1).attr("href")).toBe("https://arxiv.org/abs/2501.12948");
  });

  it("extracts figures and captions", () => {
    const $ = load(`<figure id="f1"><img src="fig.png"><figcaption>Figure 1. A caption.</figcaption></figure>`);
    const figures = extractFigures($);
    expect(figures).toHaveLength(1);
    expect(figures[0].caption).toContain("A caption");
    expect(figures[0].imageUrls).toEqual(["fig.png"]);
  });

  it("detects math blocks conservatively", () => {
    const $ = load(`<div class="ltx_equation" id="e1"><span class="ltx_Math">x</span></div><math display="block"><mi>y</mi></math>`);
    const math = extractMath($);
    expect(math.some((item) => item.kind === "mathml")).toBe(true);
    expect(math.some((item) => item.kind === "html" && item.unsafe)).toBe(true);
  });

  it("splits sections by semantic sections", () => {
    const $ = load(`<body><section id="s1"><h2>Intro</h2><p>A</p></section><section id="s2"><h2>Methods</h2></section></body>`);
    const sections = extractSections($);
    expect(sections.map((section) => section.title)).toEqual(["Intro", "Methods"]);
  });

  it("preserves figure-caption adjacency in cleaned paper", () => {
    const paper = extractPaper(`<html><body><h1>Test</h1><section id="s1"><h2>Intro</h2><figure><img src="/x.png"><figcaption>Cap</figcaption></figure></section></body></html>`, sourceUrl);
    expect(paper.cleanedHtml).toMatch(/<figure/);
    expect(paper.cleanedHtml.indexOf("<figcaption")).toBeGreaterThan(paper.cleanedHtml.indexOf("<img"));
  });

  it("generates report fields", () => {
    const paper = extractPaper(`<html><body><h1>Test</h1><section><h2>Intro</h2><p>A</p></section><div class="ltx_bibitem">Ref</div></body></html>`, sourceUrl);
    const report = buildReport(paper);
    expect(report.sourceUrl).toBe(sourceUrl);
    expect(report.detectedSections).toContain("Intro");
    expect(report.generatedAt).toBeTruthy();
  });

  it("removes arXiv inline list markers before EPUB styling", () => {
    const cleaned = cleanHtml(`<ul class="ltx_itemize"><li class="ltx_item" style="list-style-type:none;"><span class="ltx_tag ltx_tag_item">•</span><p>Readable item</p></li></ul>`, sourceUrl);
    expect(cleaned.html).toContain("<li");
    expect(cleaned.html).toContain("Readable item");
    expect(cleaned.html).not.toContain("ltx_tag_item");
  });

  it("converts one-column arXiv tables into reflowable bordered blocks", () => {
    const cleaned = cleanHtml(`<figure class="ltx_table"><table><tbody><tr><td class="ltx_border_tt">A conversation</td></tr><tr><td>continues here</td></tr><tr><td class="ltx_border_bb">and ends here</td></tr></tbody></table><figcaption>Table 1</figcaption></figure>`, sourceUrl);
    expect(cleaned.html).toContain("paperflow-simple-table");
    expect(cleaned.html).toContain("ltx_border_tt");
    expect(cleaned.html).toContain("ltx_border_bb");
    expect(cleaned.html).not.toContain("<tr");
  });

  it("disables external links while preserving their text", () => {
    const cleaned = cleanHtml(`<a href="https://example.com/paper">external ref</a><a href="#local">local ref</a>`, sourceUrl);
    expect(cleaned.html).toContain("external ref");
    expect(cleaned.html).toContain("paperflow-external-link");
    expect(cleaned.html).not.toContain("href=\"https://example.com/paper\"");
    expect(cleaned.html).not.toContain("data-paperflow-url");
    expect(cleaned.html).toContain("href=\"#local\"");
  });
});
