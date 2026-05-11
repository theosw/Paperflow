import path from "node:path";
import { chromium } from "playwright";

export async function renderUrlOrFile(target: string, outFile: string): Promise<void> {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 820, height: 1180 }, deviceScaleFactor: 1 });
  const url = /^https?:\/\//i.test(target) ? target : `file://${path.resolve(target).replace(/\\/g, "/")}`;
  await page.goto(url, { waitUntil: "networkidle", timeout: 60000 });
  await page.screenshot({ path: outFile, fullPage: true });
  await browser.close();
}
