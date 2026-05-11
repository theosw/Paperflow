export const kindleCss = `
body {
  font-family: serif;
  line-height: 1.45;
  margin: 0;
  padding: 0;
}

h1, h2, h3, h4 {
  line-height: 1.2;
  page-break-after: avoid;
}

p {
  margin: 0.65em 0;
}

a {
  color: inherit;
  text-decoration: underline;
}

img, svg {
  max-width: 100%;
  height: auto;
}

figure {
  margin: 1em 0;
  page-break-inside: avoid;
}

figcaption, .ltx_caption {
  display: block;
  font-size: 0.9em;
  line-height: 1.35;
  margin-top: 0.35em;
}

table {
  max-width: 100%;
  border-collapse: collapse;
}

.paperflow-equation,
.ltx_equation,
.ltx_equationgroup,
.ltx_para > .ltx_Math,
math[display="block"] {
  display: block;
  text-align: center;
  overflow-x: auto;
  overflow-y: hidden;
  max-width: 100%;
  margin: 0.85em 0;
  white-space: nowrap;
}

.paperflow-inline-equation,
math:not([display="block"]) {
  white-space: nowrap;
}

.paperflow-title {
  font-size: 1.5em;
  line-height: 1.2;
  margin-bottom: 0.4em;
}

.paperflow-authors {
  font-size: 0.95em;
  margin-bottom: 1em;
}
`;
