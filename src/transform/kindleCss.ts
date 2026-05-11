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

.paperflow-external-link {
  text-decoration: none;
}

img, svg {
  max-width: 100%;
  height: auto;
}

.paperflow-inline-math-img {
  display: inline;
  max-height: 1.25em;
  width: auto;
  vertical-align: -0.25em;
}

.paperflow-display-math-img {
  display: block;
  max-width: 100%;
  width: auto;
  height: auto;
  margin: 0.85em auto;
}

.paperflow-table-img {
  display: block;
  max-width: 100%;
  width: auto;
  height: auto;
  margin: 0.85em auto;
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
  margin: 0.75em auto;
}

th, td {
  padding: 0.18em 0.35em;
  vertical-align: top;
}

.ltx_table {
  overflow-x: auto;
}

.ltx_tabular {
  width: auto;
}

.paperflow-simple-table {
  display: block;
  margin: 0.85em 0;
  padding: 0.35em 0.45em;
}

.ltx_align_center {
  text-align: center;
}

.ltx_align_left {
  text-align: left;
}

.ltx_align_right {
  text-align: right;
}

.ltx_border_t,
.ltx_border_tt {
  border-top: 1px solid currentColor;
}

.ltx_border_b,
.ltx_border_bb {
  border-bottom: 1px solid currentColor;
}

.ltx_border_l {
  border-left: 1px solid currentColor;
}

.ltx_border_r {
  border-right: 1px solid currentColor;
}

.ltx_border_tt {
  border-top-width: 2px;
}

.ltx_border_bb {
  border-bottom-width: 2px;
}

.paperflow-equation,
.ltx_equation,
.ltx_equationgroup,
math[display="block"] {
  display: block;
  text-align: center;
  overflow-x: auto;
  overflow-y: hidden;
  max-width: 100%;
  margin: 0.85em 0;
  white-space: nowrap;
}

.ltx_equation,
.ltx_equationgroup,
.ltx_eqn_table {
  width: 100%;
  margin: 1em 0;
}

.ltx_eqn_cell {
  padding: 0.25em 0.35em;
}

.ltx_eqn_cell math[display="block"],
.paperflow-equation math[display="block"] {
  font-size: 1.2em;
  line-height: 1.35;
}

.ltx_eqn_cell .ltx_Math,
.paperflow-equation .ltx_Math {
  max-width: 100%;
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
