# Paperflow

Paperflow is a local-first, CLI-first MVP that converts semantic arXiv HTML papers into reflowable EPUB files for Kindle-style and small e-reader screens.

## Changelog

### Unreleased

- Normalize downloaded raster figures for Kindle by downscaling oversized images, flattening transparency, and forcing sane density metadata before embedding.
- Render large data tables as PNG fallbacks and unwrap equation layout tables to avoid Kindle/KF8 table chunk errors.
- Convert external web links to plain text spans to avoid Kindle errors while preserving readable link text.
- Rewrite cross-chapter internal links after EPUB generation so citations and section links target the correct XHTML file on Kindle.
- Render arXiv MathML TeX annotations to Kindle-safe PNG image fallbacks for EPUB reading content.
- Increase display MathML sizing inside arXiv equation blocks while leaving inline math unchanged.
- Normalize one-column arXiv tables into bordered reflowable blocks so template text is not forced into table-row line breaks.
- Patch generated EPUB navigation files with a nested table of contents derived from section and subsection headings.
- Preserve arXiv table border classes with Kindle-friendly CSS.
- Remove arXiv inline list marker spans to avoid doubled bullets in EPUB readers.
- Write both latest and timestamped EPUB/debug outputs for easier manual comparison.

### 2026-05-10

- Created the initial Paperflow MVP with arXiv HTML fetch, parsing, cleaning, asset embedding, EPUB generation, reports, QA screenshots, and tests.

The starting point is arXiv HTML, for example:

```sh
paperflow convert https://arxiv.org/html/2501.12948v1 --out output/deepseek-r1.epub
```

Paperflow intentionally avoids PDF extraction and OCR. PDFs preserve print layout, not reading structure, and small e-readers suffer when academic PDFs require pan-and-zoom. arXiv HTML gives the converter headings, links, figures, captions, references, and math representations that can be reshaped into a single-column EPUB.

## Install

```sh
npm install
npm run build
npm link
```

For development without linking:

```sh
npm run paperflow -- convert https://arxiv.org/html/2501.12948v1 --out output/deepseek-r1.epub
```

## Commands

Convert:

```sh
paperflow convert https://arxiv.org/html/2501.12948v1 --out output/deepseek-r1.epub
```

Inspect only:

```sh
paperflow inspect https://arxiv.org/html/2501.12948v1
```

Validate an EPUB container:

```sh
paperflow validate output/deepseek-r1.epub
```

QA compare with Playwright screenshots:

```sh
paperflow qa https://arxiv.org/html/2501.12948v1 output/debug/cleaned.html
```

Optional LLM QA, only when `OPENAI_API_KEY` is available:

```sh
paperflow qa https://arxiv.org/html/2501.12948v1 output/debug/cleaned.html --llm
```

## Output

For `--out output/deepseek-r1.epub`, Paperflow writes:

```text
output/deepseek-r1.epub
output/deepseek-r1-YYYYMMDD-HHMMSS.epub
output/debug/source.html
output/debug/cleaned.html
output/debug/report.json
output/debug/assets/
output/debug/deepseek-r1-YYYYMMDD-HHMMSS/source.html
output/debug/deepseek-r1-YYYYMMDD-HHMMSS/cleaned.html
output/debug/deepseek-r1-YYYYMMDD-HHMMSS/report.json
output/debug/deepseek-r1-YYYYMMDD-HHMMSS/assets/
```

The requested `--out` path is always the latest copy. Timestamped EPUB and debug folders are kept so manual test runs can be compared.

`report.json` includes the source URL, title, detected sections, figure/equation/reference counts, image download results, preserved internal link count, warnings, possible math failures, and generation time.

## EPUB Design

The generated EPUB uses a minimal, single-column stylesheet:

- Reflowable layout
- No JavaScript
- No academic multi-column layout
- Responsive figures
- Captions directly below figures
- Centered display equations with horizontal overflow handling
- Preserved internal links and citation/reference links where possible

## Math Strategy

Paperflow is conservative:

- Preserve MathML when present.
- Preserve SVG equations when present.
- Preserve equation images when present.
- Wrap complex HTML/CSS math in scrollable equation containers.
- Avoid plain-text math conversion unless no better representation exists.
- Report potentially unsafe math in `possibleMathFailures`.

## Sideloading to Kindle

Common options:

- Use Amazon Send to Kindle with the generated `.epub`.
- Email the EPUB to your Kindle address if your account supports it.
- Connect the device by USB and transfer with Calibre or another EPUB manager.

Kindle conversion behavior varies, especially for MathML. Check equations after sideloading.

## Known Limitations

- Kindle support for MathML may be inconsistent.
- Some equations may need SVG or image fallback.
- arXiv HTML varies by paper.
- TikZ-heavy papers may still fail.
- EPUB readers differ significantly.
- Paperflow prioritizes readability over pixel-perfect fidelity.

## Future Roadmap

- Local web UI
- Drag/drop HTML
- Official arXiv URL normalization from `/abs` or `/pdf` to `/html`
- TeX source download and LaTeXML Docker conversion
- EPUB preview
- Kindle-specific profile
- Kobo-specific profile
- BOOX/browser profile
- Annotation export
- Zotero integration
- Readwise export
- Section-level LLM summaries
- “Skim mode” EPUB containing abstract, figures, conclusion, and references only

## Tests

```sh
npm test
```
