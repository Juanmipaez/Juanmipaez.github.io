# Library notes: from a LaTeX notebook to the site

Each subject in the library is one LaTeX notebook (`~/Universidad/<Materia>/Cuaderno/`).
On the site it becomes:

- **one downloadable PDF** with the whole notebook: `public/notes/<id>/<id>.pdf`, linked from the subject page and from every topic;
- **one page per topic** (each `\section`, or each `\chapter` in a `book`), read like a blog post with KaTeX: `src/content/notes/<id>/<NN-slug>.md` → `/library/<id>/<NN-slug>` (and `/es/…`).

The `.tex` is the source of truth. The `.md` files are **generated** by `scripts/notes/import.mjs` and are regenerated every time it runs, because the notebooks keep changing. Fix problems in the `.tex` or in `scripts/notes/subjects/<id>.json`, never by hand in the `.md`. Only these frontmatter lines survive a re-run (keep them as JSON strings/arrays): `titleEn`, `topicsEn`, `partEn`, `summary`, `summaryEn` (and `titleEs`/`topicsEs`/`partEs`/`summaryEs` for English notes).

## Tools
`latexmk` with pdflatex/xelatex, `pandoc` (`sudo pacman -S pandoc-cli`) and `pdftocairo` (poppler). None of them run on GitHub: the generated `.md`, PDF and SVG files are committed.

## One subject, one branch
1. `git switch main && git pull && git switch -c notes/<id>`
2. Write `scripts/notes/subjects/<id>.json` (copy one that exists; options below). In `src/content/subjects/<id>.md` set `pdf: /notes/<id>/<id>.pdf` and `semester`.
3. `node scripts/notes/import.mjs <id>` compiles the notebook, writes the topic pages and figures, and prints a report:
   - *numbering differs from the PDF*: a box was counted differently than LaTeX did, usually a numbered environment missing from `boxes`;
   - *unresolved references*: a `\ref` whose `\label` isn't in the `.aux`;
   - *figures*: a TikZ picture or an image that didn't convert;
   - *pandoc skipped*: commands pandoc dropped. Most are layout (`\smallskip`, `\needspace`), but look for any that are content and add them to `macros` or `replace`.
   Re-run until the report only lists harmless layout commands. `--only 03` converts a single file and `--skip-pdf` reuses the last compile.
4. Add the translations to each `.md`: `titleEn` and `topicsEn` (Claude drafts them, Juanmi reviews). The body stays in Spanish.
5. `npm run dev` and read every topic: `/library/<id>`, prev/next, both themes, 390px width, `/es/library/<id>`.
6. Checks:
   ```bash
   npm run build
   grep -rl 'katex-error' dist/ | wc -l    # must be 0: math KaTeX could not parse
   grep -rl 'cc0000' dist/ | wc -l         # must be 0: a command KaTeX doesn't know (shown in red)
   ```
7. Show the diff, write the commit message, and Juanmi commits and opens the PR.

## Subject config (`scripts/notes/subjects/<id>.json`)
| key | meaning |
|---|---|
| `source` | notebook folder (`~` allowed) |
| `main` | main file, default `main.tex` |
| `engine` | `pdf`, `xelatex` or `lualatex` |
| `sections` | folder with one file per topic (`secciones`, `capitulos`) |
| `level` | `section` (article) or `chapter` (book): what one page is |
| `includeMacros` | commands in `main.tex` that include a topic file, default `["input","include"]` (e.g. add `"capitulo"`) |
| `language`, `semester` | copied to every topic |
| `macroFiles` | preamble files whose `\newcommand`s pandoc should expand (`\R`, `\norm`…) |
| `macros` | add or override macros: `{"libro": "[1]{[SC #1]}"}`; `null` removes one |
| `boxes` | environment → `{kind, label, numbered, runIn, args, name, title, src}`; see the defaults at the top of `import.mjs`. `kind` is the CSS class: `formal`, `intuition`, `alert`, `note`, `proof`, `plain`. `src` is the argument that holds a book reference: it is collected, never shown. With several books in `cite`, it can start with the key and hold several places split by `;` (`[SC p.~132; KL Def.~4.2]`); a part with no known key (`RFC 2104`) is reported and left out |
| `dropBoxes` | default boxes to ignore |
| `cite` | book citations: `{"key": "KC", "macros": ["libro"], "pattern": "…"}` (or an array, one per book). `macros` are one-argument commands whose argument is a place in the book (`\libro{§3.1, p.~79}`); `pattern` is a regex for citations typed as text, group 1 = the place (default `[KEY, …]`). See *Book references* below |
| `codeEnvs` | environments shown as code blocks (e.g. `{"consola": "text"}`); a `[title=…]` option becomes a small heading above the block |
| `figMacros` | commands that draw a picture: `{"arreglo": {"args": "omm", "alt": 2}}`. Each call is compiled like a TikZ figure; `inline: true` puts it in the line or table cell as an `<img>`; `alt` is the argument used as alt text. `\newcommand`s defined inside a topic file are moved to the figures document |
| `lines` | pseudocode line commands: `{"PL": "numbered", "PLfig": "plain", "PLs": "gap"}`. `\PL{level}{text}` becomes a numbered line indented by level; leading `\quad`s stay as gaps |
| `stepMacro` | the command that opens a line with a step label (`\St{3}` → "Step 3:", hanging) |
| `replace` | `[regex, replacement]` pairs applied to every topic file first |
| `order` | `{file: number}` overrides for topic numbers (files without a leading number get 90+) |

## What the converter does
- Boxes are numbered in document order with a counter reset per topic, like LaTeX's `resultado`, and checked against the `.aux`.
- `\ref`/`\eqref` become links that show the PDF's number. Links to another topic use `/library/<id>/<slug>#label`, and the topic page rewrites them for the Spanish site (`localizeHtml` in `src/data/content.ts`).
- Labelled equations get `\tag{n}` and an anchor. `align`/`gather` become `aligned`/`gathered`, except when they hold several `\label`s: then they stay `align`/`gather` with one `\tag` per row (`(15a)`…`(15e)`), and rows without a label get `\notag`.
- Topics (the frontmatter list, the tags and the page's contents column) are plain text: simple math in a `\subsection` title becomes Unicode (`$\lambda^*$` → λ*, `$\ell_1$` → ℓ₁).
- TikZ pictures are compiled with the notebook's own preamble (`preview` package) and converted to SVG. `\includegraphics` PDFs are converted too. Figures sit on a light "paper" card in both themes (`--figPaper`).
- **Book references.** Notes have no citations in the text: every `cite` match and every box `src` argument is removed (with the `; `, space or `()` it leaves behind) and summed up per topic in the frontmatter, e.g. `references: ["KC §3.1–3.5"]` (sections from `§3.1` or `Teo. 3.1.2`; pages only for places with no section). The topic page shows it as "based on: KC §3.1–3.5", linked to the subject page, which lists the full books from `references` in `src/content/subjects/<id>.md` (copy them from the notebook's `main.tex`/`.bib`; never fill in what isn't there). Internal links (`\ref`) are not citations and stay.
- `\paragraph{X}` becomes bold run-in text and `\qedhere` is dropped (the ∎ comes from CSS).
- `tabularx` becomes `tabular` (pandoc skips `tabularx`), and `@{…}` is dropped from `\multicolumn` specs. `\ensuremath` left inside math by a macro is removed (KaTeX doesn't have it).
