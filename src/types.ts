export interface Asset {
  originalUrl: string;
  absoluteUrl: string;
  localPath: string;
  epubPath: string;
  mediaType: string;
  ok: boolean;
  error?: string;
}

export interface PaperFigure {
  id?: string;
  caption?: string;
  imageUrls: string[];
}

export interface PaperMath {
  id?: string;
  kind: "mathml" | "svg" | "image" | "html" | "text";
  unsafe: boolean;
}

export interface PaperSection {
  id: string;
  title: string;
  level: number;
  html: string;
}

export interface PaperReference {
  id?: string;
  text: string;
}

export interface PaperDocument {
  sourceUrl: string;
  title: string;
  authors: string[];
  abstract?: string;
  cleanedHtml: string;
  sections: PaperSection[];
  figures: PaperFigure[];
  math: PaperMath[];
  references: PaperReference[];
  internalLinksPreserved: number;
  warnings: string[];
  possibleMathFailures: string[];
}

export interface ConversionReport {
  sourceUrl: string;
  title: string;
  detectedSections: string[];
  numberOfFigures: number;
  numberOfEquations: number;
  numberOfReferences: number;
  imagesDownloaded: number;
  brokenImages: string[];
  internalLinksPreserved: number;
  warnings: string[];
  possibleMathFailures: string[];
  generatedAt: string;
}
