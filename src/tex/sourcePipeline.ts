import path from "node:path";
import fs from "fs-extra";
import { downloadArxivSource } from "./downloadSource.js";
import { unpackSourceArchive } from "./unpackSource.js";
import { findMainTexFile } from "./findMainTex.js";
import { convertTexWithLatexml } from "./convertLatexml.js";

export interface SourcePipelineResult {
  sourceArchive: string;
  sourceDir: string;
  mainTexPath: string;
  html: string;
  latexmlHtmlPath: string;
}

export interface PreparedArxivSource {
  sourceArchive: string;
  sourceDir: string;
  mainTexPath: string;
}

export async function prepareArxivSource(input: string, debugDir: string): Promise<PreparedArxivSource> {
  const sourceRoot = path.join(debugDir, "source-tex");
  const archiveDir = path.join(sourceRoot, "archive");
  const unpackDir = path.join(sourceRoot, "unpacked");
  const sourceArchive = await downloadArxivSource(input, archiveDir);
  const sourceDir = await unpackSourceArchive(sourceArchive, unpackDir);
  const main = await findMainTexFile(sourceDir);
  return {
    sourceArchive,
    sourceDir,
    mainTexPath: main.path
  };
}

export async function buildHtmlFromArxivSource(input: string, debugDir: string): Promise<SourcePipelineResult> {
  const sourceRoot = path.join(debugDir, "source-tex");
  const latexmlDir = path.join(sourceRoot, "latexml");
  const prepared = await prepareArxivSource(input, debugDir);
  const converted = await convertTexWithLatexml(prepared.mainTexPath, latexmlDir);
  const html = await fs.readFile(converted.htmlPath, "utf8");
  return {
    ...prepared,
    html,
    latexmlHtmlPath: converted.htmlPath
  };
}
