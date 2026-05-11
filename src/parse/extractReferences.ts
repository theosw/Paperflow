import type * as cheerio from "cheerio";
import type { PaperReference } from "../types.js";

export function extractReferences($: cheerio.CheerioAPI): PaperReference[] {
  const refs: PaperReference[] = [];
  const containers = $("section, div").filter((_, element) => {
    const node = $(element);
    const id = node.attr("id") ?? "";
    const cls = node.attr("class") ?? "";
    const heading = node.find("h1,h2,h3,h4").first().text();
    return /bib|ref/i.test(id) || /ltx_bibliography|references/i.test(cls) || /^references$/i.test(heading.trim());
  });

  const root = containers.first();
  const items = root.length ? root.find("li, .ltx_bibitem, p") : $(".ltx_bibitem");
  items.each((_, element) => {
    const node = $(element);
    const text = node.text().replace(/\s+/g, " ").trim();
    if (text.length > 8) refs.push({ id: node.attr("id"), text });
  });

  return refs;
}
