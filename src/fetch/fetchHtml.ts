import { validateArxivHtmlUrl } from "../parse/url.js";

export async function fetchHtml(inputUrl: string): Promise<string> {
  const url = validateArxivHtmlUrl(inputUrl);
  const response = await fetch(url, {
    headers: {
      "user-agent": "Paperflow/0.1 (+local-first EPUB conversion)"
    }
  });

  if (!response.ok) {
    throw new Error(`Failed to fetch ${url.href}: ${response.status} ${response.statusText}`);
  }

  const contentType = response.headers.get("content-type") ?? "";
  if (!contentType.includes("text/html")) {
    throw new Error(`Expected HTML but received content-type: ${contentType || "unknown"}`);
  }

  return response.text();
}
