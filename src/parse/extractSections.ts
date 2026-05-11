import type * as cheerio from "cheerio";
import type { PaperSection } from "../types.js";

function stableId(raw: string, index: number): string {
  return raw || `paperflow-section-${index + 1}`;
}

export function extractSections($: cheerio.CheerioAPI): PaperSection[] {
  const sections: PaperSection[] = [];
  const candidates = $("section").filter((_, element) => {
    const node = $(element);
    return node.find("h1,h2").first().length > 0 || /ltx_section|ltx_bibliography|ltx_appendix/i.test(node.attr("class") ?? "");
  });

  if (candidates.length > 0) {
    candidates.each((index, element) => {
      const node = $(element);
      const heading = node.find("h1,h2,h3").first();
      const title = heading.text().replace(/\s+/g, " ").trim() || `Section ${index + 1}`;
      const level = Number((heading.get(0)?.tagName ?? "h2").replace("h", "")) || 2;
      const id = stableId(node.attr("id") ?? heading.attr("id") ?? "", index);
      if (!node.attr("id")) node.attr("id", id);
      sections.push({ id, title, level, html: $.html(node) });
    });
  }

  if (sections.length === 0) {
    const body = $("body");
    sections.push({
      id: "paperflow-document",
      title: $("title").text().trim() || "Paper",
      level: 1,
      html: body.html() ?? $.root().html() ?? ""
    });
  }

  return sections;
}
