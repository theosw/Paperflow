import sanitizeHtml from "sanitize-html";
import { load } from "cheerio";
import { kindleCss } from "./kindleCss.js";
import { rewriteLinks } from "./rewriteUrls.js";
import { wrapComplexMath } from "../parse/extractMath.js";

export interface CleanResult {
  html: string;
  internalLinksPreserved: number;
}

function disableExternalLinks($: ReturnType<typeof load>): void {
  $("a[href]").each((_, element) => {
    const node = $(element);
    const href = node.attr("href");
    if (!href || !/^https?:\/\//i.test(href)) return;
    const classes = [node.attr("class"), "paperflow-external-link"].filter(Boolean).join(" ");
    const span = $("<span></span>");
    for (const attr of ["id", "title"]) {
      const value = node.attr(attr);
      if (value) span.attr(attr, value);
    }
    span.attr("class", classes);
    span.attr("title", node.attr("title") ?? href);
    span.append(node.contents());
    node.replaceWith(span);
  });
}

function normalizeSingleColumnTables($: ReturnType<typeof load>): void {
  $("figure.ltx_table table").each((_, table) => {
    const tableNode = $(table);
    const rows = tableNode.find("> tbody > tr, > tr").toArray();
    if (rows.length < 2) return;

    const cells = rows.map((row) => $(row).children("td, th").toArray());
    if (cells.some((rowCells) => rowCells.length !== 1)) return;

    const block = $('<div class="paperflow-simple-table"></div>');
    const firstCell = $(cells[0][0]);
    const lastCell = $(cells[cells.length - 1][0]);
    if (firstCell.hasClass("ltx_border_t") || firstCell.hasClass("ltx_border_tt")) {
      block.addClass(firstCell.hasClass("ltx_border_tt") ? "ltx_border_tt" : "ltx_border_t");
    }
    if (lastCell.hasClass("ltx_border_b") || lastCell.hasClass("ltx_border_bb")) {
      block.addClass(lastCell.hasClass("ltx_border_bb") ? "ltx_border_bb" : "ltx_border_b");
    }

    for (const [index, rowCells] of cells.entries()) {
      if (index > 0) block.append(" ");
      block.append($(rowCells[0]).contents().clone());
    }

    tableNode.replaceWith(block);
  });
}

export function cleanHtml(sourceHtml: string, sourceUrl: string): CleanResult {
  const $ = load(sourceHtml, { xmlMode: false });
  $("script, iframe, style link[rel='stylesheet'], nav, .ltx_page_logo, .ltx_role_navigation").remove();
  $(".ltx_tag_item").remove();
  normalizeSingleColumnTables($);
  $("body *").removeAttr("style");
  wrapComplexMath($);
  const internalLinksPreserved = rewriteLinks($, sourceUrl);
  disableExternalLinks($);

  const body = $("body").html() ?? $.root().html() ?? "";
  const sanitized = sanitizeHtml(body, {
    allowedTags: sanitizeHtml.defaults.allowedTags.concat([
      "html", "head", "body", "section", "article", "figure", "figcaption",
      "img", "svg", "path", "g", "defs", "use", "symbol", "line", "polyline", "polygon", "rect", "circle", "ellipse", "text",
      "math", "mi", "mn", "mo", "ms", "mtext", "mspace", "mrow", "msup", "msub", "msubsup", "mfrac", "msqrt", "mroot", "mtable", "mtr", "mtd", "munderover", "munder", "mover", "semantics", "annotation", "annotation-xml"
    ]),
    allowedAttributes: {
      "*": ["id", "class", "title", "role", "aria-label"],
      a: ["href", "id", "class", "title"],
      img: ["src", "alt", "title", "width", "height", "class", "id"],
      svg: ["viewBox", "width", "height", "xmlns", "class", "id", "aria-hidden", "role"],
      path: ["d", "fill", "stroke", "stroke-width", "transform"],
      g: ["transform", "fill", "stroke", "stroke-width"],
      use: ["href", "xlink:href"],
      text: ["x", "y", "dx", "dy", "transform"],
      math: ["display", "xmlns", "id", "class"],
      annotation: ["encoding"],
      "annotation-xml": ["encoding"]
    },
    allowedSchemes: ["http", "https", "mailto", "data"],
    allowedSchemesByTag: {
      img: ["http", "https", "data"]
    },
    transformTags: {
      img: (_tag, attribs) => {
        const next = { ...attribs };
        delete next.loading;
        return { tagName: "img", attribs: next };
      }
    }
  });

  return {
    html: `<!doctype html><html><head><meta charset="utf-8"><style>${kindleCss}</style></head><body>${sanitized}</body></html>`,
    internalLinksPreserved
  };
}
