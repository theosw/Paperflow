import { describe, expect, it } from "vitest";
import { kindleCss } from "../transform/kindleCss.js";

describe("kindle CSS", () => {
  it("maps arXiv table border classes to visible EPUB borders", () => {
    expect(kindleCss).toContain(".ltx_border_tt");
    expect(kindleCss).toContain("border-top");
    expect(kindleCss).toContain(".ltx_border_bb");
    expect(kindleCss).toContain("border-bottom");
  });

  it("scales display MathML without affecting inline math", () => {
    expect(kindleCss).toContain('.ltx_eqn_cell math[display="block"]');
    expect(kindleCss).toContain("font-size: 1.2em");
    expect(kindleCss).toContain("math:not([display=\"block\"])");
  });
});
