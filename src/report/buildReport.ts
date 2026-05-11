import type { Asset, ConversionReport, PaperDocument } from "../types.js";

export function buildReport(paper: PaperDocument, assets: Asset[] = []): ConversionReport {
  return {
    sourceUrl: paper.sourceUrl,
    title: paper.title,
    detectedSections: paper.sections.map((section) => section.title),
    numberOfFigures: paper.figures.length,
    numberOfEquations: paper.math.length,
    numberOfReferences: paper.references.length,
    imagesDownloaded: assets.filter((asset) => asset.ok).length,
    brokenImages: assets.filter((asset) => !asset.ok).map((asset) => `${asset.absoluteUrl}: ${asset.error ?? "unknown error"}`),
    internalLinksPreserved: paper.internalLinksPreserved,
    warnings: paper.warnings,
    possibleMathFailures: paper.possibleMathFailures,
    generatedAt: new Date().toISOString()
  };
}
