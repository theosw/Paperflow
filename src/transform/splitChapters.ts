import type { PaperDocument, PaperSection } from "../types.js";

export interface Chapter {
  title: string;
  content: string;
}

export function splitChapters(paper: PaperDocument): Chapter[] {
  const front = [
    `<h1 class="paperflow-title">${paper.title}</h1>`,
    paper.authors.length ? `<p class="paperflow-authors">${paper.authors.join(", ")}</p>` : "",
    paper.abstract ? `<section id="paperflow-abstract"><h2>Abstract</h2><p>${paper.abstract}</p></section>` : ""
  ].filter(Boolean).join("\n");

  const chapters: Chapter[] = [{ title: "Front Matter", content: front }];
  const sectionChapters = paper.sections.map((section: PaperSection) => ({
    title: section.title,
    content: section.html
  }));
  return chapters.concat(sectionChapters);
}
