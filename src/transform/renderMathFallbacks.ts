import path from "node:path";
import fs from "fs-extra";
import sharp from "sharp";
import type * as cheerio from "cheerio";

interface MathJaxRenderer {
  tex2svg: (tex: string, options: { display: boolean }) => unknown;
  outerHTML: (node: unknown) => string;
}

let mathjaxReady: Promise<MathJaxRenderer> | undefined;

async function loadMathJax() {
  mathjaxReady ??= (async () => {
    const [{ mathjax }, { TeX }, { SVG }, { liteAdaptor }, { RegisterHTMLHandler }, { AllPackages }] = await Promise.all([
      import("mathjax-full/js/mathjax.js"),
      import("mathjax-full/js/input/tex.js"),
      import("mathjax-full/js/output/svg.js"),
      import("mathjax-full/js/adaptors/liteAdaptor.js"),
      import("mathjax-full/js/handlers/html.js"),
      import("mathjax-full/js/input/tex/AllPackages.js")
    ]);
    const adaptor = liteAdaptor();
    RegisterHTMLHandler(adaptor);
    const tex = new TeX({ packages: AllPackages });
    const svg = new SVG({ fontCache: "none" });
    const html = mathjax.document("", { InputJax: tex, OutputJax: svg });
    return {
      tex2svg: (source: string, options: { display: boolean }) => html.convert(source, options),
      outerHTML: (node: unknown) => adaptor.outerHTML(node as any)
    };
  })();
  return await mathjaxReady;
}

function texFromMath($: cheerio.CheerioAPI, element: any): string | undefined {
  const annotation = $(element).find("annotation[encoding='application/x-tex']").first().text().trim();
  return annotation || $(element).attr("alttext")?.trim();
}

function extractSvg(markup: string): string {
  const start = markup.indexOf("<svg");
  const end = markup.lastIndexOf("</svg>");
  if (start === -1 || end === -1) return markup;
  return markup.slice(start, end + "</svg>".length);
}

export interface MathFallbackResult {
  rendered: number;
  failed: string[];
}

export async function renderMathFallbacks($: cheerio.CheerioAPI, assetsDir: string): Promise<MathFallbackResult> {
  await fs.ensureDir(assetsDir);
  const { tex2svg, outerHTML } = await loadMathJax();
  const failed: string[] = [];
  let rendered = 0;

  for (const element of $("math").toArray()) {
    const node = $(element);
    const tex = texFromMath($, element);
    if (!tex) {
      failed.push(node.attr("id") ?? `math-${rendered + failed.length + 1}`);
      continue;
    }

    const display = node.attr("display") === "block";
    const id = node.attr("id") ?? `paperflow-math-${rendered + 1}`;
    const fileName = `math-${String(rendered + 1).padStart(4, "0")}.png`;
    const outputPath = path.join(assetsDir, fileName);

    try {
      const svgNode = tex2svg(tex, { display });
      const svg = extractSvg(outerHTML(svgNode));
      const svgBuffer = Buffer.from(svg);
      try {
        await sharp(svgBuffer, { density: 220 }).png().trim({ background: "#ffffff" }).toFile(outputPath);
      } catch (error) {
        if (!(error instanceof Error) || !error.message.includes("window too large")) throw error;
        await sharp(svgBuffer, { density: 220 }).png().toFile(outputPath);
      }
      const classes = [
        display ? "paperflow-display-math-img" : "paperflow-inline-math-img",
        node.attr("class") ?? ""
      ].filter(Boolean).join(" ");
      node.replaceWith(`<img id="${id}" class="${classes}" src="assets/${fileName}" alt="${tex.replaceAll('"', "&quot;")}">`);
      rendered += 1;
    } catch (error) {
      failed.push(`${id}: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  return { rendered, failed };
}
