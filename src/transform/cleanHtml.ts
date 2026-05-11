import sanitizeHtml from "sanitize-html";
import { load } from "cheerio";
import { kindleCss } from "./kindleCss.js";
import { rewriteLinks } from "./rewriteUrls.js";
import { wrapComplexMath } from "../parse/extractMath.js";

export interface CleanResult {
  html: string;
  internalLinksPreserved: number;
}

export function cleanHtml(sourceHtml: string, sourceUrl: string): CleanResult {
  const $ = load(sourceHtml, { xmlMode: false });
  $("script, iframe, style link[rel='stylesheet'], nav, .ltx_page_logo, .ltx_role_navigation").remove();
  $("body *").removeAttr("style");
  wrapComplexMath($);
  const internalLinksPreserved = rewriteLinks($, sourceUrl);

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
