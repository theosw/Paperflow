import path from "node:path";
import fs from "fs-extra";
import { chromium } from "playwright";
import type * as cheerio from "cheerio";
import sharp from "sharp";
import { kindleCss } from "./kindleCss.js";

export interface TableFallbackResult {
  rendered: number;
}

function textForAlt($: cheerio.CheerioAPI, element: any): string {
  return $(element).text().replace(/\s+/g, " ").trim().slice(0, 500);
}

export function unwrapEquationTables($: cheerio.CheerioAPI): number {
  let unwrapped = 0;
  $("table.ltx_eqn_table").each((_, element) => {
    const table = $(element);
    const block = $('<div class="paperflow-equation"></div>');
    table.find("td, th").each((__, cell) => {
      block.append($(cell).contents().clone());
      block.append(" ");
    });
    table.replaceWith(block);
    unwrapped += 1;
  });
  return unwrapped;
}

export async function renderLargeTableFallbacks($: cheerio.CheerioAPI, assetsDir: string): Promise<TableFallbackResult> {
  await fs.ensureDir(assetsDir);
  const candidates = $("table").filter((_, element) => {
    const table = $(element);
    if (table.hasClass("ltx_eqn_table") || table.closest(".paperflow-equation").length) return false;
    const cellCount = table.find("td, th").length;
    return cellCount > 80 || $.html(table).length > 8000;
  }).toArray();

  if (candidates.length === 0) return { rendered: 0 };

  const browser = await chromium.launch();
  let rendered = 0;
  try {
    for (const element of candidates) {
      const table = $(element);
      const fileName = `table-${String(rendered + 1).padStart(4, "0")}.png`;
      const outputPath = path.join(assetsDir, fileName);
      const html = `<!doctype html><html><head><meta charset="utf-8"><style>${kindleCss} body{background:white;color:black;padding:16px;} table{font-size:18px;}</style></head><body>${$.html(table)}</body></html>`;
      const page = await browser.newPage({ viewport: { width: 1400, height: 1400 }, deviceScaleFactor: 1 });
      await page.setContent(html, { waitUntil: "load" });
      const locator = page.locator("table").first();
      await locator.screenshot({ path: outputPath });
      await page.close();
      const normalized = await sharp(outputPath)
        .resize({ width: 1400, withoutEnlargement: true })
        .flatten({ background: "#ffffff" })
        .withMetadata({ density: 72 })
        .png({ compressionLevel: 9, adaptiveFiltering: true })
        .toBuffer();
      await fs.writeFile(outputPath, normalized);
      const alt = textForAlt($, element).replaceAll('"', "&quot;");
      table.replaceWith(`<img class="paperflow-table-img" src="assets/${fileName}" alt="${alt}">`);
      rendered += 1;
    }
  } finally {
    await browser.close();
  }

  return { rendered };
}
