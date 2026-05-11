import path from "node:path";
import fs from "fs-extra";

export interface TexCandidate {
  path: string;
  score: number;
  reasons: string[];
}

export async function findMainTexFile(sourceDir: string): Promise<TexCandidate> {
  const files = await fs.readdir(sourceDir, { recursive: true, withFileTypes: true });
  const texFiles = files
    .filter((entry) => entry.isFile() && entry.name.toLowerCase().endsWith(".tex"))
    .map((entry) => path.join(entry.parentPath, entry.name));

  if (texFiles.length === 0) {
    throw new Error("No .tex files found in arXiv source archive.");
  }

  const candidates: TexCandidate[] = [];
  for (const filePath of texFiles) {
    const content = await fs.readFile(filePath, "utf8");
    const reasons: string[] = [];
    let score = 0;
    if (/\\documentclass\b/.test(content)) {
      score += 50;
      reasons.push("contains documentclass");
    }
    if (/\\begin\s*\{document\}/.test(content)) {
      score += 40;
      reasons.push("contains begin document");
    }
    if (/\\bibliography\b|\\printbibliography\b/.test(content)) {
      score += 5;
      reasons.push("contains bibliography command");
    }
    if (/main|paper|article/i.test(path.basename(filePath))) {
      score += 3;
      reasons.push("main-like filename");
    }
    candidates.push({ path: filePath, score, reasons });
  }

  candidates.sort((a, b) => b.score - a.score || a.path.length - b.path.length);
  if (candidates[0].score <= 0) {
    throw new Error("Could not confidently identify the main TeX file.");
  }
  return candidates[0];
}
