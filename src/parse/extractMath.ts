import type * as cheerio from "cheerio";
import type { PaperMath } from "../types.js";

export function extractMath($: cheerio.CheerioAPI): PaperMath[] {
  const seen = new Set<string>();
  const math: PaperMath[] = [];

  function add(element: any, kind: PaperMath["kind"], unsafe: boolean) {
    const node = $(element);
    const key = node.attr("id") ?? `${kind}:${math.length}:${node.text().slice(0, 40)}`;
    if (seen.has(key)) return;
    seen.add(key);
    math.push({ id: node.attr("id"), kind, unsafe });
  }

  $("math").each((_, element) => add(element, "mathml", false));
  $("svg").filter((_, element) => {
    const node = $(element);
    return node.closest(".ltx_Math, .ltx_equation, .ltx_equationgroup").length > 0 || /math|equation/i.test(node.attr("class") ?? "");
  }).each((_, element) => add(element, "svg", false));
  $("img").filter((_, element) => /math|equation|ltx_Math/i.test([$(element).attr("class"), $(element).attr("alt"), $(element).attr("src")].join(" "))).each((_, element) => add(element, "image", false));
  $(".ltx_Math, .ltx_equation, .ltx_equationgroup, .ltx_eqn_cell").each((_, element) => {
    const node = $(element);
    if (node.find("math, svg, img").length === 0) add(element, "html", true);
  });

  return math;
}

export function wrapComplexMath($: cheerio.CheerioAPI): void {
  $(".ltx_equation, .ltx_equationgroup, .ltx_eqn_cell").each((_, element) => {
    const node = $(element);
    if (!node.hasClass("paperflow-equation")) node.addClass("paperflow-equation");
  });
  $(".ltx_Math").each((_, element) => {
    const node = $(element);
    if (node.closest(".paperflow-equation, .ltx_equation, .ltx_equationgroup").length === 0) {
      node.addClass("paperflow-inline-equation");
    }
  });
}
