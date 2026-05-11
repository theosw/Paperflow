import path from "node:path";
import fs from "fs-extra";
import { describe, expect, it } from "vitest";
import { normalizeArxivId, arxivEprintUrlFromId, arxivHtmlUrlFromId } from "../tex/arxivId.js";
import { findMainTexFile } from "../tex/findMainTex.js";

describe("arXiv TeX source helpers", () => {
  it("normalizes arXiv IDs and URLs", () => {
    expect(normalizeArxivId("2501.12948v1")).toBe("2501.12948v1");
    expect(normalizeArxivId("https://arxiv.org/abs/2501.12948")).toBe("2501.12948");
    expect(normalizeArxivId("https://arxiv.org/pdf/2501.12948v1.pdf")).toBe("2501.12948v1");
    expect(normalizeArxivId("arxiv:hep-th/9901001v2")).toBe("hep-th/9901001v2");
  });

  it("builds arXiv source and html URLs", () => {
    expect(arxivEprintUrlFromId("2501.12948v1")).toBe("https://arxiv.org/e-print/2501.12948v1");
    expect(arxivHtmlUrlFromId("2501.12948v1")).toBe("https://arxiv.org/html/2501.12948v1");
  });

  it("finds the likely main TeX file", async () => {
    const dir = path.join(process.cwd(), "output", "test-tex-main");
    await fs.emptyDir(dir);
    await fs.writeFile(path.join(dir, "section.tex"), "\\section{Only a section}");
    await fs.writeFile(path.join(dir, "paper.tex"), "\\documentclass{article}\\begin{document}Hello\\end{document}");
    const main = await findMainTexFile(dir);
    expect(path.basename(main.path)).toBe("paper.tex");
    expect(main.score).toBeGreaterThan(80);
    await fs.remove(dir);
  });
});
