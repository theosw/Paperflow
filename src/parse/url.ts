export function validateArxivHtmlUrl(input: string): URL {
  let url: URL;
  try {
    url = new URL(input);
  } catch {
    throw new Error(`Invalid URL: ${input}`);
  }

  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error("Only http and https URLs are supported.");
  }

  if (url.hostname !== "arxiv.org" && url.hostname !== "www.arxiv.org") {
    throw new Error("Only arXiv HTML URLs are supported in the MVP.");
  }

  if (!url.pathname.startsWith("/html/")) {
    throw new Error("Expected an arXiv HTML URL like https://arxiv.org/html/2501.12948v1.");
  }

  return url;
}

export function outputStemFromPath(outFile: string): string {
  const name = outFile.split(/[\\/]/).pop() ?? "paperflow.epub";
  return name.replace(/\.epub$/i, "") || "paperflow";
}
