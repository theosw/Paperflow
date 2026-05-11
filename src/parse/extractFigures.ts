import type * as cheerio from "cheerio";
import type { PaperFigure } from "../types.js";

export function extractFigures($: cheerio.CheerioAPI): PaperFigure[] {
  const figures: PaperFigure[] = [];

  $("figure, .ltx_figure, .ltx_table").each((_, element) => {
    const node = $(element);
    const imageUrls = node.find("img").map((__, img) => $(img).attr("src")).get().filter(Boolean);
    const caption = node.find("figcaption, .ltx_caption").first().text().replace(/\s+/g, " ").trim();
    if (imageUrls.length || caption) {
      figures.push({
        id: node.attr("id"),
        caption: caption || undefined,
        imageUrls
      });
    }
  });

  return figures;
}
