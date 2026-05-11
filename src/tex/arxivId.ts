const modernId = /\b(\d{4}\.\d{4,5})(v\d+)?\b/i;
const oldStyleId = /\b([a-z-]+(?:\.[A-Z]{2})?\/\d{7})(v\d+)?\b/i;

export function normalizeArxivId(input: string): string {
  const trimmed = input.trim();
  let candidate = trimmed;

  try {
    const url = new URL(trimmed);
    if (!/(^|\.)arxiv\.org$/i.test(url.hostname)) {
      throw new Error("Only arXiv URLs or IDs are supported.");
    }
    const parts = url.pathname.split("/").filter(Boolean);
    const marker = parts.findIndex((part) => ["abs", "pdf", "html", "e-print"].includes(part));
    candidate = marker >= 0 ? parts.slice(marker + 1).join("/") : parts.join("/");
    candidate = candidate.replace(/\.pdf$/i, "");
  } catch {
    candidate = trimmed.replace(/^arxiv:/i, "").replace(/\.pdf$/i, "");
  }

  const match = candidate.match(modernId) ?? candidate.match(oldStyleId);
  if (!match) {
    throw new Error(`Could not find an arXiv identifier in: ${input}`);
  }
  return `${match[1]}${match[2] ?? ""}`;
}

export function arxivHtmlUrlFromId(id: string): string {
  return `https://arxiv.org/html/${normalizeArxivId(id)}`;
}

export function arxivEprintUrlFromId(id: string): string {
  return `https://arxiv.org/e-print/${normalizeArxivId(id)}`;
}
