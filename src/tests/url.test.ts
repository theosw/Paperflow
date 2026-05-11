import { describe, expect, it } from "vitest";
import { validateArxivHtmlUrl } from "../parse/url.js";

describe("URL validation", () => {
  it("accepts arXiv HTML URLs", () => {
    expect(validateArxivHtmlUrl("https://arxiv.org/html/2501.12948v1").pathname).toBe("/html/2501.12948v1");
  });

  it("rejects non-html arXiv URLs", () => {
    expect(() => validateArxivHtmlUrl("https://arxiv.org/pdf/2501.12948v1")).toThrow(/HTML URL/);
  });

  it("rejects non-arXiv URLs", () => {
    expect(() => validateArxivHtmlUrl("https://example.com/html/2501.12948v1")).toThrow(/arXiv/);
  });
});
