import path from "node:path";
import fs from "fs-extra";
import { arxivEprintUrlFromId, normalizeArxivId } from "./arxivId.js";

export async function downloadArxivSource(input: string, outDir: string): Promise<string> {
  const id = normalizeArxivId(input);
  await fs.ensureDir(outDir);
  const sourcePath = path.join(outDir, `${id.replace(/[\\/]/g, "_")}.src`);
  const response = await fetch(arxivEprintUrlFromId(id), {
    headers: {
      "user-agent": "Paperflow/0.1 (+local-first EPUB conversion)"
    }
  });
  if (!response.ok) {
    throw new Error(`Failed to fetch arXiv source ${id}: ${response.status} ${response.statusText}`);
  }
  await fs.writeFile(sourcePath, Buffer.from(await response.arrayBuffer()));
  return sourcePath;
}
