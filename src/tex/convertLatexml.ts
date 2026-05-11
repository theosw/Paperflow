import path from "node:path";
import { spawn } from "node:child_process";
import fs from "fs-extra";

export interface LatexmlResult {
  htmlPath: string;
  command: string;
}

function run(command: string, args: string[], cwd: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { cwd, stdio: "pipe" });
    let stderr = "";
    child.stderr.on("data", (chunk) => {
      stderr += chunk.toString();
    });
    child.on("error", reject);
    child.on("close", (code) => {
      if (code === 0) resolve();
      else reject(new Error(`${command} exited with ${code}\n${stderr}`));
    });
  });
}

export async function convertTexWithLatexml(mainTexPath: string, outDir: string): Promise<LatexmlResult> {
  await fs.ensureDir(outDir);
  const htmlPath = path.join(outDir, "latexml.html");
  const cwd = path.dirname(mainTexPath);
  const args = [
    "--dest",
    htmlPath,
    "--format=html5",
    "--mathsvg",
    "--graphicimages",
    mainTexPath
  ];

  try {
    await run("latexmlc", args, cwd);
  } catch (error) {
    throw new Error(`LaTeXML conversion failed. Install latexmlc or use a Docker-based LaTeXML setup before using TeX source conversion.\n${error instanceof Error ? error.message : String(error)}`);
  }

  return { htmlPath, command: `latexmlc ${args.join(" ")}` };
}
