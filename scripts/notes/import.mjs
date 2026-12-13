#!/usr/bin/env node
// Imports one subject's LaTeX notebook into the library.
//
//   node scripts/notes/import.mjs <subject-id> [--skip-pdf] [--skip-figs] [--only <NN>]
//
// Reads scripts/notes/subjects/<subject-id>.json, then:
//   1. compiles the notebook with latexmk → public/notes/<id>/<id>.pdf (and keeps main.aux)
//   2. reads \newlabel entries from the .aux, so references use the real numbers
//   3. turns every \section (or \chapter) file into src/content/notes/<id>/<NN-slug>.md
//      (pandoc + scripts/notes/display-math.lua), with numbered boxes, anchors and links
//   4. renders TikZ pictures and included PDF figures to SVG → public/notes/<id>/fig/
//   5. prints a report of what it could not translate
//
// The .tex is the source of truth: re-running regenerates the .md files. Fix problems in the
// .tex or in the subject's .json. Only titleEn/topicsEn/partEn/summary/summaryEn are kept
// from an existing .md (write them as JSON strings/arrays, as the script does).
// Needs: latexmk (+ pdflatex/xelatex), pandoc, pdftocairo. See docs/NOTES_WORKFLOW.md.

import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '../..');

// ---------------------------------------------------------------- CLI + config
const args = process.argv.slice(2);
const id = args.find((a) => !a.startsWith('--'));
const flag = (name) => args.includes(`--${name}`);
const onlyIdx = args.indexOf('--only');
const only = onlyIdx >= 0 ? args[onlyIdx + 1] : undefined;
if (!id) {
  console.error('usage: node scripts/notes/import.mjs <subject-id> [--skip-pdf] [--skip-figs] [--only <NN>]');
  process.exit(1);
}
const cfgPath = path.join(here, 'subjects', `${id}.json`);
if (!fs.existsSync(cfgPath)) {
  console.error(`no config: ${path.relative(root, cfgPath)}`);
  process.exit(1);
}
const cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
const expandHome = (p) => p.replace(/^~(?=\/|$)/, os.homedir());
const source = expandHome(cfg.source);
const level = cfg.level ?? 'section'; // what one note is: 'section' or 'chapter'
const sub = level === 'chapter' ? 'section' : 'subsection'; // its subdivisions → h2 / topics
const engine = cfg.engine ?? 'pdf'; // 'pdf' | 'xelatex' | 'lualatex'
const lang = cfg.language ?? 'es';

// Boxes: environment → how to show it. Subject configs add or override entries.
//   kind: formal | intuition | alert | proof | plain   (CSS class nb-<kind>, see styles/components/notes.css)
//   label: visible name; numbered: uses the shared result counter
//   args: LaTeX arguments after \begin{env}: 'o' optional [..], 'm' mandatory {..}
//   name: index of the argument shown as "(…)"; title: index of an argument that replaces the label
//   src: index of an argument that holds a book reference ("Teo. 1.1.2, p. 6"); it is not shown,
//        only collected into the note's `references` (book = the first entry of cfg.cite, or the
//        key it starts with: "KL Def.~3.25"; see srcRefs)
//   fold: folded box, closed by default: <details class="nb …"><summary>label</summary><div class="nb-body">…
//         (no JS; the title, or the label, becomes the <summary>)
const defaultBoxes = {
  definicion: { kind: 'formal', label: 'Definición', numbered: true, args: 'oo', name: 0, src: 1 },
  teorema: { kind: 'formal', label: 'Teorema', numbered: true, args: 'oo', name: 0, src: 1 },
  lema: { kind: 'formal', label: 'Lema', numbered: true, args: 'oo', name: 0, src: 1 },
  proposicion: { kind: 'formal', label: 'Proposición', numbered: true, args: 'oo', name: 0, src: 1 },
  corolario: { kind: 'formal', label: 'Corolario', numbered: true, args: 'oo', name: 0, src: 1 },
  ejemplo: { kind: 'plain', label: 'Ejemplo', numbered: true, runIn: true, args: 'o', name: 0 },
  observacion: { kind: 'plain', label: 'Observación', numbered: true, runIn: true, args: 'o', name: 0 },
  idea: { kind: 'intuition', label: 'Idea', runIn: true, args: '' },
  proof: { kind: 'proof', label: 'Prueba', runIn: true, args: 'o', title: 0, fold: true },
};
const boxes = { ...defaultBoxes, ...(cfg.boxes ?? {}) };
for (const k of cfg.dropBoxes ?? []) delete boxes[k];

// Book citations: removed from the text and collected into the note's `references` frontmatter.
//   cite: { key: "KC", macros: ["libro"], pattern?: "regex" }   (or an array of them, one per book)
//   macros: one-argument commands whose argument is a place in the book: \libro{§3.1, p.~79}
//   pattern: citations typed as text; group 1 is the place. Default: "[KEY, …]"
const escapeRe = (t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const cites = [cfg.cite ?? []].flat().map((c) => ({
  key: c.key,
  macros: c.macros ?? [],
  pattern: new RegExp(c.pattern ?? `\\[${escapeRe(c.key)},\\s*([^\\]]+)\\]`, 'g'),
}));

const work = path.join(process.env.NOTES_WORKDIR ?? path.join(os.tmpdir(), 'juanmi-site-notes'), id);
const outNotes = path.join(root, 'src/content/notes', id);
const outPublic = path.join(root, 'public/notes', id);
const outFigs = path.join(outPublic, 'fig');
const report = { warnings: [], pandoc: [], refs: [], numbers: [], figs: [] };

// ---------------------------------------------------------------- helpers
const run = (cmd, argv, opts = {}) => {
  const r = spawnSync(cmd, argv, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, ...opts });
  if (r.error) throw new Error(`${cmd}: ${r.error.message}`);
  return r;
};
const need = (cmd) => {
  if (run('sh', ['-c', `command -v ${cmd}`]).status !== 0) {
    console.error(`missing tool: ${cmd}`);
    process.exit(1);
  }
};

/** Index just after the group that opens at s[i] (s[i] is `open`), honouring nesting and \-escapes. */
function groupEnd(s, i, open, close) {
  let depth = 0;
  for (let j = i; j < s.length; j++) {
    const c = s[j];
    if (c === '\\') { j++; continue; }
    if (c === open) depth++;
    else if (c === close && --depth === 0) return j + 1;
  }
  throw new Error(`unbalanced ${open}${close} near: ${s.slice(i, i + 60)}`);
}

/** Splits an align/gather body into rows at the `\\` that are not inside braces or a nested environment. */
function splitRows(body) {
  const rows = [];
  let depth = 0, start = 0;
  for (let j = 0; j < body.length; j++) {
    const c = body[j];
    if (c === '{') depth++;
    else if (c === '}') depth--;
    else if (c === '\\') {
      if (body.startsWith('\\begin{', j)) depth++;
      else if (body.startsWith('\\end{', j)) depth--;
      else if (body[j + 1] === '\\' && depth === 0) { rows.push(body.slice(start, j)); start = j + 2; }
      j++;
    }
  }
  rows.push(body.slice(start));
  return rows.filter((r) => r.trim());
}

const roman = (n) => [[10, 'x'], [9, 'ix'], [5, 'v'], [4, 'iv'], [1, 'i']].reduce((acc, [v, r]) => { while (n >= v) { acc += r; n -= v; } return acc; }, '');
const counterFormats = {
  arabic: (n) => String(n), roman, Roman: (n) => roman(n).toUpperCase(),
  alph: (n) => String.fromCharCode(96 + n), Alph: (n) => String.fromCharCode(64 + n),
};

/**
 * Rewrites every \begin{enumerate}[label=…] as an itemize whose \items carry
 * the label as text, wrapped in <div class="nb-labelled"> so CSS can drop the bullets.
 */
function labelledLists(s, mark, block) {
  const openRe = /\\begin\{enumerate\}\s*\[([^\]]*label\s*=[^\]]*)\]/g;
  for (;;) {
    const opens = [...s.matchAll(openRe)];
    if (!opens.length) return s;
    // the last labelled list in the file has no labelled list inside it, so work back from the end
    const m = opens[opens.length - 1];
    const bodyStart = m.index + m[0].length;
    let depth = 1, i = -1, end = -1;
    const tok = /\\(begin|end)\{enumerate\}/g;
    tok.lastIndex = bodyStart;
    for (let t; (t = tok.exec(s)); ) {
      depth += t[1] === 'begin' ? 1 : -1;
      if (depth === 0) { end = t.index; i = tok.lastIndex; break; }
    }
    if (end < 0) throw new Error(`unclosed enumerate near: ${s.slice(m.index, m.index + 60)}`);
    const label = m[1].match(/label\s*=\s*(\{[^}]*\}|[^,]*)/)[1].replace(/^\{|\}$/g, '').trim();
    let body = s.slice(bodyStart, end), n = 0, d = 0, out = '';
    // number only this list's own \items (not those of nested itemize/enumerate)
    for (const part of body.split(/(\\begin\{(?:itemize|enumerate|description)\}|\\end\{(?:itemize|enumerate|description)\}|\\item\b(?:\s*\[[^\]]*\])?)/)) {
      if (/^\\begin/.test(part)) d++;
      else if (/^\\end/.test(part)) d--;
      if (d === 0 && /^\\item\b/.test(part)) {
        const text = label.replace(/\\(arabic|roman|Roman|alph|Alph)\*/g, (_, f) => counterFormats[f](n + 1));
        n++;
        out += `\\item ${mark(`<span class="nb-item-label">${text}</span>`)} `;
      } else out += part;
    }
    s = s.slice(0, m.index) + block('<div class="nb-labelled">') + `\\begin{itemize}${out}\\end{itemize}` + block('</div>') + s.slice(i);
  }
}

/** Reads LaTeX arguments (spec like 'oo' or 'mo') starting at i. Returns { values, end }. */
function readArgs(s, i, spec) {
  const values = [];
  let j = i;
  for (const kind of spec) {
    let k = j;
    while (k < s.length && /[ \t]/.test(s[k])) k++;
    if (s[k] === '\n' && kind === 'o') { values.push(undefined); continue; }
    while (k < s.length && /\s/.test(s[k])) k++;
    const open = kind === 'o' ? '[' : '{';
    if (s[k] === open) {
      const end = groupEnd(s, k, open, kind === 'o' ? ']' : '}');
      values.push(s.slice(k + 1, end - 1));
      j = end;
    } else values.push(undefined);
  }
  return { values, end: j };
}

/** Removes % comments, except inside verbatim-like environments. */
function stripComments(s, verbatimEnvs) {
  const re = new RegExp(`\\\\begin\\{(${verbatimEnvs.join('|')})\\}[\\s\\S]*?\\\\end\\{\\1\\}`, 'g');
  const kept = [];
  s = s.replace(re, (m) => `\u0000${kept.push(m) - 1}\u0000`);
  s = s
    .split('\n')
    .map((line) => {
      for (let i = 0; i < line.length; i++) {
        if (line[i] === '\\') { i++; continue; }
        if (line[i] === '%') return line.slice(0, i).replace(/\s+$/, '') + (i === 0 ? '\u0001' : '');
      }
      return line;
    })
    .filter((l) => l !== '\u0001') // whole-line comments disappear
    .join('\n');
  return s.replace(/\u0000(\d+)\u0000/g, (_, n) => kept[+n]);
}

/** Ranges [start, end) of math in a LaTeX string. */
function mathRanges(s) {
  const out = [];
  const re = /\\\[[\s\S]*?\\\]|\\\([\s\S]*?\\\)|\$\$[\s\S]*?\$\$|(?<!\\)\$(?:\\\$|[^$])+?\$/g;
  for (const m of s.matchAll(re)) out.push([m.index, m.index + m[0].length]);
  return out;
}
const inRanges = (ranges, i) => ranges.some(([a, b]) => i >= a && i < b);

const greek = {
  alpha: 'α', beta: 'β', gamma: 'γ', delta: 'δ', epsilon: 'ε', varepsilon: 'ε', theta: 'θ', kappa: 'κ',
  lambda: 'λ', mu: 'μ', nu: 'ν', xi: 'ξ', pi: 'π', rho: 'ρ', sigma: 'σ', tau: 'τ', phi: 'φ', varphi: 'φ',
  chi: 'χ', psi: 'ψ', omega: 'ω', Gamma: 'Γ', Delta: 'Δ', Lambda: 'Λ', Sigma: 'Σ', Phi: 'Φ', Omega: 'Ω',
  ell: 'ℓ', infty: '∞', nabla: '∇',
};
const subDigits = '₀₁₂₃₄₅₆₇₈₉';

/** LaTeX title → plain text for frontmatter (topics are shown as text: simple $math$ becomes Unicode). */
function plain(t) {
  // \texorpdfstring{TeX}{text}: keep the text version
  let s = t.replace(/\\texorpdfstring\{((?:[^{}]|\{[^{}]*\})*)\}\{((?:[^{}]|\{[^{}]*\})*)\}/g, '$2');
  s = s.replace(/\$([^$]*)\$/g, (_, m) => m
    .replace(/\\([A-Za-z]+)(?![A-Za-z])/g, (c, name) => greek[name] ?? c)
    .replace(/_\{?(\d)\}?/g, (_, d) => subDigits[d])
    .replace(/\^\{?\*\}?/g, '*'));
  for (let k = 0; k < 4; k++) s = s.replace(/\\(?:texttt|emph|textbf|textit|textsc|textsf|mathrm|text|en)\{([^{}]*)\}/g, '$1');
  return s
    .replace(/\\#/g, '#').replace(/\\&/g, '&').replace(/\\_/g, '_').replace(/\\%/g, '%')
    .replace(/---/g, '—').replace(/--/g, '–').replace(/``|''/g, '"').replace(/~/g, ' ')
    .replace(/\\ldots|\\dots/g, '…').replace(/\\[,;: ]/g, ' ')
    .replace(/\\[a-zA-Z]+\*?/g, '').replace(/[{}]/g, '')
    .replace(/\s+/g, ' ').trim();
}
const escHtml = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const anchorId = (label) => label.replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '');

/**
 * Cuts s[a, b) (a citation) and tidies what is left around it: no space before the punctuation
 * that followed it, no orphan separator ("dar; [KC, …])" → "dar)"), no empty "()".
 */
function cutCite(s, a, b) {
  const before = s.slice(0, a);
  const ws = before.match(/[ \t~]*(?:\n[ \t~]*)?$/)[0];
  let prev = before.slice(0, before.length - ws.length);
  let after = s.slice(b).replace(/^[ \t~]+/, '');
  // the citation opened a paragraph (or the file): just drop it and the space after it
  if (prev === '' || /\n[ \t]*$/.test(prev)) return before + after;
  const next = after[0];
  if (next !== undefined && !/[.,;:)\]}\n]/.test(next)) return before + after; // a word follows: keep one space
  if (next === '\n' && !/^\n\s*\n/.test(after)) return before + after; // the sentence goes on next line
  if (/[;,]$/.test(prev)) prev = prev.slice(0, -1).replace(/[ \t~]+$/, ''); // "a; [KC, …]." → "a."
  if (/\($/.test(prev) && next === ')') { prev = prev.slice(0, -1).replace(/[ \t~]+$/, ''); after = after.slice(1); } // "()"
  return prev + after;
}

/** Removes every configured citation from s. Returns the text and the [key, place] pairs it found. */
function takeCites(s) {
  const hits = []; // [start, end, key, place]
  for (const c of cites) {
    for (const mac of c.macros) {
      const re = new RegExp(`\\\\${mac}\\s*\\{`, 'g');
      for (let m; (m = re.exec(s)); ) {
        const end = groupEnd(s, m.index + m[0].length - 1, '{', '}');
        hits.push([m.index, end, c.key, s.slice(m.index + m[0].length, end - 1)]);
        re.lastIndex = end;
      }
    }
    for (const m of s.matchAll(c.pattern)) hits.push([m.index, m.index + m[0].length, c.key, m[1] ?? '']);
  }
  hits.sort((x, y) => y[0] - x[0]); // cut from the end so earlier offsets stay valid
  const found = [];
  let floor = Infinity;
  for (const [a, b, key, place] of hits) {
    if (b > floor) continue; // overlaps a citation already cut
    s = cutCite(s, a, b);
    floor = a;
    found.unshift([key, place]);
  }
  return { s, found };
}

/**
 * A box's book-reference argument → [key, place] pairs. "Teo. 1.1.2, p. 6" belongs to the first
 * book in cfg.cite; when the notebook cites several books, the argument can start with a key and
 * hold several places split by ";": "SC p.~132; KL Def.~4.2". A part that names no configured book
 * ("RFC 2104") is reported and left out.
 */
function srcRefs(arg, file) {
  if (!cites.length) return [];
  const keyed = (part) => cites.find((c) => part.startsWith(c.key + ' ') || part.startsWith(c.key + '~'));
  const parts = arg.split(';').map((p) => p.trim()).filter(Boolean);
  if (!parts.some(keyed)) return [[cites[0].key, arg]];
  const out = [];
  for (const part of parts) {
    const c = keyed(part);
    if (c) out.push([c.key, part.slice(c.key.length + 1)]);
    else report.warnings.push(`${file}: reference "${part}" names no book in cite, left out`);
  }
  return out;
}

/**
 * [key, place] pairs → one line per book, e.g. "KC §3.1–3.4, pp. 319–323".
 * A place gives its section (§3.1, or Teo./Ej./Prob. 3.1.2 → 3.1); places with no section give pages.
 */
function summarizeRefs(found) {
  const byKey = new Map();
  for (const [key, place] of found) {
    if (!byKey.has(key)) byKey.set(key, { secs: new Set(), pages: [], other: new Set() });
    const r = byKey.get(key);
    const p = plain(place.replace(/\\S\b\s*/g, '§'));
    const secs = [];
    for (const m of p.matchAll(/§\s*(\d+)\.(\d+)(?:\s*[–-]\s*(\d+)\.(\d+))?/g)) {
      const [, c, a, c2, b] = m.map(Number);
      if (c2 === c) for (let k = a; k <= b; k++) secs.push(`${c}.${k}`);
      else secs.push(`${c}.${a}`, ...(c2 ? [`${c2}.${b}`] : []));
    }
    for (const m of p.matchAll(/\b(?:Teos?|Ejs?|Probs?|Cor|Lema|Def|Prop|Alg)\.?\s*(\d+)\.(\d+)\.\d+(?:\s*[–-]\s*(\d+)\.(\d+)\.\d+)?/g)) {
      secs.push(`${m[1]}.${m[2]}`, ...(m[3] ? [`${m[3]}.${m[4]}`] : []));
    }
    if (secs.length) { secs.forEach((x) => r.secs.add(x)); continue; }
    const pp = p.match(/\bpp?\.\s*(\d+(?:\s*[–-]\s*\d+)?(?:\s*,\s*\d+(?:\s*[–-]\s*\d+)?)*)/);
    if (pp) for (const part of pp[1].split(',')) { const [x, y] = part.split(/[–-]/).map(Number); r.pages.push([x, y || x]); }
    else r.other.add(p); // neither a section nor a page: keep it as written
  }
  const out = [];
  const rank = (k) => { const i = cites.findIndex((c) => c.key === k); return i < 0 ? cites.length : i; };
  for (const [key, { secs, pages, other }] of [...byKey].sort((x, y) => rank(x[0]) - rank(y[0]))) {
    const parts = [];
    const sorted = [...secs].map((x) => x.split('.').map(Number)).sort((x, y) => x[0] - y[0] || x[1] - y[1]);
    const runs = [];
    for (const [c, k] of sorted) {
      const run = runs.at(-1);
      if (run && run.c === c && run.to === k - 1) run.to = k;
      else runs.push({ c, from: k, to: k });
    }
    const secText = runs.flatMap(({ c, from, to }) =>
      to - from >= 2 ? [`${c}.${from}–${c}.${to}`] : Array.from({ length: to - from + 1 }, (_, i) => `${c}.${from + i}`));
    if (secText.length) parts.push(`§${secText.join(', ')}`);
    pages.sort((x, y) => x[0] - y[0]);
    const merged = [];
    for (const [x, y] of pages) {
      const m = merged.at(-1);
      if (m && x <= m[1] + 1) m[1] = Math.max(m[1], y);
      else merged.push([x, y]);
    }
    if (merged.length) {
      const one = merged.length === 1 && merged[0][0] === merged[0][1];
      parts.push(`${one ? 'p.' : 'pp.'} ${merged.map(([x, y]) => (x === y ? x : `${x}–${y}`)).join(', ')}`);
    }
    parts.push(...other);
    out.push(`${key} ${parts.join(', ')}`.trim());
  }
  return out;
}

// ---------------------------------------------------------------- 0. tools + work dir
need('latexmk');
need('pandoc');
need('pdftocairo');
fs.mkdirSync(work, { recursive: true });
const workSrc = path.join(work, 'src');
const build = path.join(workSrc, 'build');

// ---------------------------------------------------------------- 1. compile the PDF
if (!flag('skip-pdf') || !fs.existsSync(path.join(build, 'main.aux'))) {
  fs.rmSync(workSrc, { recursive: true, force: true });
  fs.cpSync(source, workSrc, {
    recursive: true,
    filter: (p) => !/(^|\/)(build|\.git|\.vscode|verificacion)(\/|$)/.test(path.relative(source, p)),
  });
  const mainBase = path.basename(cfg.main ?? 'main.tex', '.tex');
  if (mainBase !== 'main') fs.renameSync(path.join(workSrc, `${mainBase}.tex`), path.join(workSrc, 'main.tex'));
  console.log(`compiling ${cfg.source}/${cfg.main ?? 'main.tex'} with ${engine}…`);
  const r = run('latexmk', ['-norc', `-${engine}`, '-interaction=nonstopmode', '-halt-on-error', '-file-line-error', '-outdir=build', 'main.tex'], { cwd: workSrc });
  if (r.status !== 0) {
    console.error(r.stdout.split('\n').filter((l) => /error|^!/i.test(l)).slice(0, 20).join('\n'));
    console.error(`latexmk failed: see ${path.join(build, 'main.log')}`);
    process.exit(1);
  }
  fs.mkdirSync(outPublic, { recursive: true });
  fs.copyFileSync(path.join(build, 'main.pdf'), path.join(outPublic, `${id}.pdf`));
  console.log(`  → public/notes/${id}/${id}.pdf`);
}

// ---------------------------------------------------------------- 2. labels from the .aux
const labels = new Map(); // label → number as printed, e.g. "3.2"
for (const f of fs.readdirSync(build).filter((f) => f.endsWith('.aux'))) {
  const aux = fs.readFileSync(path.join(build, f), 'utf8');
  for (const m of aux.matchAll(/\\newlabel\{([^}]+)\}\{\{([^{}]*(?:\{[^{}]*\}[^{}]*)*)\}/g)) {
    labels.set(m[1], plain(m[2]));
  }
}

// ---------------------------------------------------------------- 3. which files, in which order
const verbatimEnvs = ['verbatim', 'lstlisting', 'minted', ...(cfg.codeEnvs ? Object.keys(cfg.codeEnvs) : [])];
const mainTex = stripComments(fs.readFileSync(path.join(workSrc, 'main.tex'), 'utf8'), verbatimEnvs);
const preambleEnd = mainTex.indexOf('\\begin{document}');
const sectionsDir = cfg.sections ?? 'secciones';
const includeMacros = cfg.includeMacros ?? ['input', 'include'];
const files = [];
{
  let part, appendix = false, counter = 0;
  const re = new RegExp(`\\\\(part|appendix|${includeMacros.join('|')})\\b(?:\\{([^}]*)\\})?`, 'g');
  for (const m of mainTex.slice(preambleEnd).matchAll(re)) {
    if (m[1] === 'part') { part = plain(m[2] ?? ''); continue; }
    if (m[1] === 'appendix') { appendix = true; counter = 0; continue; }
    const name = (m[2] ?? '').replace(new RegExp(`^${sectionsDir}/`), '').replace(/\.tex$/, '');
    const file = path.join(workSrc, sectionsDir, `${name}.tex`);
    if (!fs.existsSync(file)) continue;
    counter++;
    const number = appendix ? String.fromCharCode(64 + counter) : String(counter);
    const lead = name.match(/^(\d+)/);
    const order = cfg.order?.[name] ?? (lead ? +lead[1] : 90 + counter);
    const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    files.push({ name, file, number, order, slug: String(slug), part, sourceFile: path.join(source, sectionsDir, `${name}.tex`) });
  }
}
if (files.length === 0) { console.error(`no ${level} files found through main.tex`); process.exit(1); }

// label → file it lives in (to build links)
const sectionRe = level === 'chapter' ? /\\chapter\*?\s*(?:\[[^\]]*\])?\s*\{/ : /\\section\*?\s*(?:\[[^\]]*\])?\s*\{/;
const labelHome = new Map();
for (const f of files) {
  const s = stripComments(fs.readFileSync(f.file, 'utf8'), verbatimEnvs);
  for (const m of s.matchAll(/\\label\{([^}]+)\}/g)) labelHome.set(m[1], f);
  // a label right after the title names the whole page: links to it get no #hash
  const tm = s.match(sectionRe);
  if (tm) {
    const after = s.slice(groupEnd(s, tm.index + tm[0].length - 1, '{', '}'));
    f.topLabel = after.match(/^\s*\\label\{([^}]+)\}/)?.[1];
  }
}

// ---------------------------------------------------------------- macros pandoc should expand
function extractMacros(texts) {
  const defs = [];
  const unsafe = /\\(par|color|textcolor|tcb|NewDocument|newenvironment|makebox|section|chapter|refstepcounter|if|fi|leftskip|hspace|vspace|smallskip|medskip|bigskip|needspace|index|detokenize|sffamily|bfseries|small|footnotesize|IfValueT|label)\b/;
  const re = /\\(newcommand|renewcommand|providecommand|DeclareMathOperator)(\*?)\s*\{?\\([A-Za-z]+)\}?/g;
  for (const t of texts) {
    for (const m of t.matchAll(re)) {
      try {
        let j = m.index + m[0].length;
        let nargs = '';
        const opt = t.slice(j).match(/^\s*\[(\d)\]/);
        if (opt) { nargs = `[${opt[1]}]`; j += opt[0].length; }
        if (t.slice(j).match(/^\s*\[/)) continue; // default-valued optional args: skip
        while (/\s/.test(t[j])) j++;
        if (t[j] !== '{') continue;
        const end = groupEnd(t, j, '{', '}');
        const body = t.slice(j + 1, end - 1);
        if (unsafe.test(body)) continue;
        const name = m[3];
        if (m[1] === 'DeclareMathOperator') defs.push([name, `\\newcommand{\\${name}}{\\operatorname${m[2]}{${body}}}`]);
        else defs.push([name, `\\newcommand{\\${name}}${nargs}{${body}}`]);
      } catch { /* malformed: skip */ }
    }
  }
  const map = new Map(defs);
  for (const [name, def] of Object.entries(cfg.macros ?? {})) map.set(name, def === null ? null : `\\newcommand{\\${name}}${def}`);
  return [...map.values()].filter(Boolean).join('\n');
}
const preambleTexts = [mainTex.slice(0, preambleEnd), ...(cfg.macroFiles ?? []).map((f) => fs.readFileSync(path.join(workSrc, f), 'utf8'))];
const macroPrelude = extractMacros(preambleTexts.map((t) => stripComments(t, verbatimEnvs)));

// ---------------------------------------------------------------- figures (collected per file, rendered at the end)
const figures = []; // { kind: 'tikz' | 'pdf', code | file, out }
const localDefs = []; // \newcommand definitions found in the topic files (for figs.tex)

// ---------------------------------------------------------------- 4. convert each file
fs.mkdirSync(outNotes, { recursive: true });
const written = new Set();

for (const f of files) {
  if (only && !f.name.startsWith(only)) continue;
  let s = stripComments(fs.readFileSync(f.file, 'utf8'), verbatimEnvs);
  const markers = []; // index → HTML or text, filled in after pandoc
  const mark = (html) => `NBMARK${markers.push(html) - 1}X`;
  const block = (html) => `\n\n${mark(html)}\n\n`;

  // literal fixes from the config, before anything else
  for (const [from, to] of cfg.replace ?? []) s = s.replace(new RegExp(from, 'g'), to);
  // \newcommand definitions inside a topic file (usually small TikZ drawings): out of the text,
  // into the figures document, which needs them to draw the calls
  for (let m, re = /\\(?:newcommand|renewcommand)\*?\s*(?:\{\\[A-Za-z]+\}|\\[A-Za-z]+)\s*(?:\[\d\])?\s*\{/g; (m = re.exec(s)); ) {
    const end = groupEnd(s, m.index + m[0].length - 1, '{', '}');
    localDefs.push(s.slice(m.index, end));
    s = s.slice(0, m.index) + s.slice(end);
    re.lastIndex = m.index;
  }
  // layout-only commands: run-in \paragraph headings become bold, \qedhere goes (the ∎ is CSS)
  s = s.replace(/\\paragraph\*?\{((?:[^{}]|\{(?:[^{}]|\{[^{}]*\})*\})*)\}/g, '\\textbf{$1}');
  s = s.replace(/\\qedhere\b/g, '');
  // book citations leave the text; what they cite goes to the frontmatter
  const taken = takeCites(s);
  s = taken.s;
  const refsFound = taken.found;

  // title (+ a label right after it: links to it point at the page itself)
  const tm = s.match(sectionRe);
  if (!tm) { report.warnings.push(`${f.name}: no \\${level}{…} found, skipped`); continue; }
  const tEnd = groupEnd(s, tm.index + tm[0].length - 1, '{', '}');
  const titleTex = s.slice(tm.index + tm[0].length, tEnd - 1);
  s = s.slice(tEnd);
  const topLabel = s.match(/^\s*\\label\{([^}]+)\}/);
  if (topLabel) s = s.slice(topLabel[0].length);

  // topics = the subdivisions' titles
  const topics = [];
  for (const m of s.matchAll(new RegExp(`\\\\${sub}\\*?\\s*(?:\\[[^\\]]*\\])?\\s*\\{`, 'g'))) {
    topics.push(plain(s.slice(m.index + m[0].length, groupEnd(s, m.index + m[0].length - 1, '{', '}') - 1)));
  }

  // code environments → verbatim (pandoc turns verbatim into code blocks); a [title=…] option
  // becomes a small heading above the block
  for (const env of Object.keys(cfg.codeEnvs ?? {})) {
    for (let m, re = new RegExp(`\\\\begin\\{${env}\\}`, 'g'); (m = re.exec(s)); ) {
      let i = m.index + m[0].length;
      let opts = '';
      if (s[i] === '[') { const e = groupEnd(s, i, '[', ']'); opts = s.slice(i + 1, e - 1); i = e; }
      const close = s.indexOf(`\\end{${env}}`, i);
      if (close < 0) break;
      // title=… or title={…}: up to the next top-level comma
      const tm = opts.match(/(?:^|,)\s*title\s*=\s*/);
      let title;
      if (tm) {
        const t = opts.slice(tm.index + tm[0].length);
        title = t[0] === '{' ? t.slice(1, groupEnd(t, 0, '{', '}') - 1) : t.split(',')[0];
      }
      const head = title ? block(`<p class="nb-code-title">${escHtml(plain(title))}</p>`) : '';
      const repl = `${head}\\begin{verbatim}${s.slice(i, close)}\\end{verbatim}`;
      s = s.slice(0, m.index) + repl + s.slice(close + `\\end{${env}}`.length);
      re.lastIndex = m.index + repl.length;
    }
  }

  // tabularx → tabular (pandoc skips tabularx): drop the width, X/L/C/R columns become l/l/c/r
  for (let m, re = /\\begin\{tabularx\}\s*\{[^{}]*\}\s*\{/g; (m = re.exec(s)); ) {
    const open = m.index + m[0].length - 1;
    const end = groupEnd(s, open, '{', '}');
    const spec = s.slice(open + 1, end - 1)
      .replace(/[><]\{(?:[^{}]|\{[^{}]*\})*\}/g, '')
      .replace(/[XL]/g, 'l').replace(/C/g, 'c').replace(/R/g, 'r');
    const head = `\\begin{tabular}{${spec}}`;
    s = s.slice(0, m.index) + head + s.slice(end);
    re.lastIndex = m.index + head.length;
  }
  s = s.replace(/\\end\{tabularx\}/g, '\\end{tabular}');
  // pandoc gives up on a table whose \multicolumn spec has @{…} or |
  s = s.replace(/(\\multicolumn\{\d+\}\{)([^{}]*(?:\{[^{}]*\}[^{}]*)*)\}/g, (_, head, spec) => `${head}${spec.replace(/@\{[^{}]*\}|\|/g, '')}}`);

  // enumerate with a custom label (enumitem's label=(\roman*) …): commonmark only has 1. / 1),
  // so the list becomes an unmarked one whose items start with the PDF's label ("(ii)"),
  // which keeps references like "Proposición 5.3(ii)" readable.
  s = labelledLists(s, mark, block);

  // display-math environments → \[ … \] with \tag from the .aux, anchors before them
  s = s.replace(/\\begin\{subequations\}|\\end\{subequations\}/g, '');
  s = s.replace(/\\begin\{(equation|align|gather|multline|flalign)(\*?)\}([\s\S]*?)\\end\{\1\2\}/g, (_, env, star, body) => {
    const ls = [...body.matchAll(/\\label\{([^}]+)\}/g)].map((m) => m[1]);
    const anchors = ls.map((l) => block(`<div class="eq-anchor" id="${anchorId(l)}"></div>`)).join('');
    // several labels in an align/gather: KaTeX numbers each row itself, so keep the environment
    // and give every row its own \tag (rows without a label get \notag, like LaTeX's \nonumber)
    if (!star && ls.length > 1 && ['align', 'gather', 'flalign'].includes(env)) {
      const rows = splitRows(body).map((row) => {
        const l = row.match(/\\label\{([^}]+)\}/);
        row = row.replace(/\\label\{[^}]+\}/g, '').replace(/\\(nonumber|notag)\b/g, '').trim();
        return `${row} ${l ? `\\tag{${labels.get(l[1]) ?? '?'}}` : '\\notag'}`;
      });
      const e = env === 'flalign' ? 'align' : env;
      return `${anchors}\\[\\begin{${e}}${rows.join(' \\\\\n')}\\end{${e}}\\]`;
    }
    body = body.replace(/\\label\{[^}]+\}/g, '').replace(/\\(nonumber|notag)\b/g, '').trim();
    if (env === 'align' || env === 'flalign') body = `\\begin{aligned}${body}\\end{aligned}`;
    if (env === 'gather') body = `\\begin{gathered}${body}\\end{gathered}`;
    if (env === 'multline') body = `\\begin{gathered}${body}\\end{gathered}`;
    const tags = ls.map((l) => labels.get(l) ?? '?');
    if (ls.length > 1) report.warnings.push(`${f.name}: one equation block has ${ls.length} labels (${ls.join(', ')}); shown as one tag`);
    const tag = !star && ls.length ? `\\tag{${tags.join(', ')}}` : '';
    return `${anchors}\\[${body}${tag}\\]`;
  });

  // figures
  let figN = 0;
  const figMarker = (fig, alt) => {
    figN++;
    const out = `${f.slug}-${figN}.svg`;
    figures.push({ ...fig, out });
    return block(`<figure class="nb-fig"><img src="/notes/${id}/fig/${out}" alt="${escHtml(alt || `Figura ${f.number}.${figN}`)}" loading="lazy" /></figure>`);
  };
  s = s.replace(/\\begin\{tikzpicture\}[\s\S]*?\\end\{tikzpicture\}/g, (code) => figMarker({ kind: 'tikz', code }));
  s = s.replace(/\\includegraphics\s*(\[[^\]]*\])?\s*\{([^}]+)\}/g, (_, _o, file) => figMarker({ kind: 'pdf', file }));
  // macros that draw a picture (\arreglo{S}{4,10,3}): each call is compiled like a TikZ figure;
  // inline ones (inside a table cell or a line of text) become an <img> in the text
  for (const [mac, spec] of Object.entries(cfg.figMacros ?? {})) {
    const re = new RegExp(`\\\\${mac}(?![A-Za-z])`, 'g');
    for (let m; (m = re.exec(s)); ) {
      const { values, end } = readArgs(s, m.index + m[0].length, spec.args ?? '');
      const code = s.slice(m.index, end);
      const alt = spec.alt !== undefined && values[spec.alt] ? plain(values[spec.alt]).replace(/\s*,\s*/g, ', ') : '';
      let html;
      if (spec.inline) {
        figN++;
        const out = `${f.slug}-${figN}.svg`;
        figures.push({ kind: 'tikz', code, out });
        html = mark(`<img class="nb-fig-inline" src="/notes/${id}/fig/${out}" alt="${escHtml(alt)}" loading="lazy" />`);
      } else html = figMarker({ kind: 'tikz', code }, alt);
      s = s.slice(0, m.index) + html + s.slice(end);
      re.lastIndex = m.index + html.length;
    }
  }

  // numbered pseudocode lines (cfg.lines: {"PL": "numbered", "PLfig": "plain", "PLs": "gap"}):
  // \PL{level}{text} → <div class="nb-pl nb-pl-<level>">, numbered by a CSS counter;
  // a leading step label (cfg.stepMacro, e.g. \St{3}) becomes <span class="nb-pl-step">
  for (const [mac, kind] of Object.entries(cfg.lines ?? {})) {
    const re = new RegExp(`\\\\${mac}(?![A-Za-z])`, 'g');
    for (let m; (m = re.exec(s)); ) {
      let html;
      let end = m.index + m[0].length;
      if (kind === 'gap') html = block('<div class="nb-pl-gap"></div>');
      else {
        const r = readArgs(s, end, 'mm');
        end = r.end;
        let [lvl, text] = r.values;
        let step = '';
        const st = cfg.stepMacro && text.match(new RegExp(`^\\s*\\\\${cfg.stepMacro}\\s*\\{([^}]*)\\}`));
        if (st) { step = mark(`<span class="nb-pl-step">Step ${escHtml(st[1])}:</span>`) + ' '; text = text.slice(st[0].length); }
        // leading \quad / \qquad are indentation: keep them as fixed gaps
        const q = text.match(/^(\s*\\q?quad\b)+/);
        if (q) step += [...q[0].matchAll(/\\(q?quad)/g)].map((x) => mark(`<span class="nb-pl-${x[1]}"></span>`)).join('');
        if (q) text = text.slice(q[0].length);
        const cls = `nb-pl nb-pl-${(lvl ?? '0').trim()}${kind === 'plain' ? ' nb-pl-plain' : ''}${step ? ' nb-pl-stepline' : ''}`;
        html = block(`<div class="${cls}">`) + `${step}${text.trim() || '~'}` + block('</div>');
      }
      s = s.slice(0, m.index) + html + s.slice(end);
      re.lastIndex = m.index + html.length;
    }
  }

  // boxes: numbered in document order, like LaTeX's shared counter (reset per section)
  let counter = 0;
  const boxStack = [];
  const boxNames = Object.keys(boxes).map((n) => n.replace('*', '\\*'));
  const boxRe = new RegExp(`\\\\(begin|end)\\{(${boxNames.join('|')})\\}`, 'g');
  let out = '';
  let last = 0;
  for (let m; (m = boxRe.exec(s)); ) {
    const [tok, which, env] = m;
    const b = boxes[env];
    out += s.slice(last, m.index);
    if (which === 'end') {
      out += block(boxes[boxStack.pop()]?.fold ? '</div></details>' : '</div>');
      last = m.index + tok.length;
      continue;
    }
    const { values, end } = readArgs(s, m.index + tok.length, b.args ?? '');
    let rest = end;
    const lab = s.slice(rest).match(/^\s*\\label\{([^}]+)\}/);
    if (lab) rest += lab[0].length;
    const number = b.numbered ? `${f.number}.${++counter}` : '';
    if (lab && b.numbered && labels.has(lab[1]) && labels.get(lab[1]) !== number) {
      report.numbers.push(`${f.name}: ${env} labelled ${lab[1]} is ${labels.get(lab[1])} in the PDF but counted as ${number}`);
    }
    const label = b.title !== undefined && values[b.title] ? null : b.label;
    const titleText = label ? `${label}${number ? ' ' + number : ''}` : '';
    const name = b.name !== undefined ? values[b.name] : b.title !== undefined ? values[b.title] : undefined;
    const srcArg = b.src !== undefined ? values[b.src] : undefined;
    const classes = [...new Set(['nb', `nb-${b.kind}`, `nb-${env.replace('*', '')}`])].join(' ');
    const idAttr = lab ? ` id="${anchorId(lab[1])}"` : '';
    boxStack.push(env);
    if (b.fold) {
      // a plain title goes straight into <summary>; one with math or a \ref needs pandoc, so it gets
      // its own paragraph inside <summary> (markdown is only parsed between blank lines)
      const title = (b.title !== undefined && values[b.title]) || b.label;
      const plainTitle = !/[\\$~{}]/.test(title);
      out += block(`<details class="${classes}"${idAttr}>`);
      out += plainTitle ? block(`<summary>${escHtml(title)}</summary>`) : block('<summary>') + `\n\n${title}\n\n` + block('</summary>');
      out += block('<div class="nb-body">');
      if (srcArg) refsFound.push(...srcRefs(srcArg, f.name));
      last = rest;
      continue;
    }
    out += block(`<div class="${classes}"${idAttr}>`);
    // the title opens the first paragraph: NBTITLE…NBNAMEEND wraps a "(name)" that pandoc converts
    // run-in titles end with a period, unless they already end with punctuation ("¿Por qué…?")
    const dot = b.runIn && !/[.?!:]\s*$/.test(plain(name ?? '')) ? '.' : '';
    const titleHtml = label ? `<span class="nb-title">${titleText}${name ? '' : dot}</span>` : '';
    let head = mark(titleHtml);
    if (name) head += label ? ` NBNAMESTART(${name})${dot}NBNAMEEND` : ` NBTITLESTART${name}${dot}NBTITLEEND`;
    if (srcArg) refsFound.push(...srcRefs(srcArg, f.name));
    out += `${head}${b.runIn ? ' ' : '\n\n'}`;
    last = rest;
  }
  out += s.slice(last);
  s = out;
  if (boxStack.length) report.warnings.push(`${f.name}: unclosed boxes ${boxStack.join(', ')}`);

  // \ref / \eqref → links (plain numbers inside math)
  const ranges = mathRanges(s);
  s = s.replace(/\\(eqref|ref|autoref|cref)\{([^}]+)\}/g, (m, kind, l, offset) => {
    const num = labels.get(l);
    if (num === undefined) { report.refs.push(`${f.name}: \\${kind}{${l}} not found in the .aux`); return '??'; }
    const text = kind === 'eqref' ? `(${num})` : num;
    if (inRanges(ranges, offset)) return text;
    const home = labelHome.get(l);
    const hash = home && home.topLabel === l ? '' : `#${anchorId(l)}`;
    const url = !home || home === f ? hash || '#' : `/library/${id}/${home.slug}${hash}`;
    return `\\href{${url}}{${text}}`;
  });
  s = s.replace(/\\pageref\{[^}]+\}/g, '');

  // any other label → an anchor
  s = s.replace(/\\label\{([^}]+)\}/g, (_, l) => block(`<div class="nb-anchor" id="${anchorId(l)}"></div>`));

  // ---- pandoc
  const doc = `${macroPrelude}\n${s}`;
  const p = run('pandoc', [
    '-f', 'latex', '-t', 'commonmark+tex_math_dollars+pipe_tables+footnotes',
    '--wrap=none', '--verbose', `--lua-filter=${path.join(here, 'display-math.lua')}`,
    ...(level === 'chapter' ? ['--shift-heading-level-by=1'] : []),
  ], { input: doc });
  if (p.status !== 0) { report.warnings.push(`${f.name}: pandoc failed: ${p.stderr.slice(0, 400)}`); continue; }
  for (const line of p.stderr.split('\n')) if (/Skipped|WARNING|Could not/i.test(line)) report.pandoc.push(`${f.name}: ${line.trim()}`);

  let md = p.stdout;
  md = md.replace(/NBNAMESTART([\s\S]*?)NBNAMEEND/g, '<span class="nb-name">$1</span>');
  md = md.replace(/NBTITLESTART([\s\S]*?)NBTITLEEND/g, '<span class="nb-title">$1</span>');
  md = md.replace(/NBMARK(\d+)X/g, (_, n) => markers[+n]);
  // macros like \ceil{…} = \ensuremath{…} land inside math, where KaTeX has no \ensuremath
  md = md.replace(/\\ensuremath\s*\{/g, '{');
  md = md.replace(/^(\s*)<span class="nb-title"><\/span>\s*/gm, '$1');
  md = md.replace(/\n{3,}/g, '\n\n').trim() + '\n';
  const leftovers = md.match(/NB(MARK|NAME|TITLE)[A-Z0-9]*/g);
  if (leftovers) report.warnings.push(`${f.name}: unreplaced markers ${[...new Set(leftovers)].join(', ')}`);

  // ---- frontmatter (keep translations written by hand)
  const outFile = path.join(outNotes, `${f.slug}.md`);
  const keep = [];
  if (fs.existsSync(outFile)) {
    const old = fs.readFileSync(outFile, 'utf8').split(/^---$/m)[1] ?? '';
    for (const line of old.split('\n')) if (/^(titleEn|titleEs|topicsEn|topicsEs|partEn|partEs|summary|summaryEn|summaryEs):/.test(line)) keep.push(line);
  }
  const q = JSON.stringify;
  const references = summarizeRefs(refsFound);
  const fm = [
    '---',
    `# Generated by scripts/notes/import.mjs from ${path.relative(path.join(os.homedir(), 'Universidad'), f.sourceFile)}.`,
    '# Edit the .tex (or scripts/notes/subjects/' + id + '.json) and re-run; only the translation/summary lines below survive.',
    `title: ${q(plain(titleTex))}`,
    `subject: ${id}`,
    `order: ${f.order}`,
    ...(f.part ? [`part: ${q(f.part)}`] : []),
    `topics: ${q(topics)}`,
    `language: ${lang}`,
    ...(cfg.semester ? [`semester: ${q(cfg.semester)}`] : []),
    `updated: ${fs.statSync(f.sourceFile).mtime.toISOString().slice(0, 10)}`,
    ...(references.length ? [`references: ${q(references)}`] : []),
    ...keep,
    'draft: false',
    '---',
    '',
  ].join('\n');
  fs.writeFileSync(outFile, fm + md);
  written.add(`${f.slug}.md`);
  console.log(`  ✓ ${f.number.padStart(2)} ${f.slug}.md  (${topics.length} topics, ${figN} figures, ${refsFound.length} citations → ${references.join('; ') || 'none'})`);
}

// ---------------------------------------------------------------- 5. figures → SVG
if (!flag('skip-figs') && figures.length) {
  fs.mkdirSync(outFigs, { recursive: true });
  const tikz = figures.filter((x) => x.kind === 'tikz');
  if (tikz.length) {
    const preamble = mainTex.slice(0, preambleEnd).replace(/\\documentclass(\[[^\]]*\])?\{[^}]*\}/, (m) => m.replace(/\{book\}|\{report\}/, '{article}'));
    const doc = `${preamble}
\\usepackage[active,tightpage]{preview}
\\PreviewEnvironment{tikzpicture}
\\setlength\\PreviewBorder{4pt}
\\begin{document}
${localDefs.join('\n')}
${tikz.map((x) => x.code).join('\n\n')}
\\end{document}
`;
    fs.writeFileSync(path.join(workSrc, 'figs.tex'), doc);
    const r = run('latexmk', ['-norc', `-${engine}`, '-interaction=nonstopmode', '-outdir=build-figs', 'figs.tex'], { cwd: workSrc });
    const pdf = path.join(workSrc, 'build-figs', 'figs.pdf');
    if (!fs.existsSync(pdf)) report.figs.push(`TikZ figures did not compile (see ${path.join(workSrc, 'build-figs', 'figs.log')})`);
    else {
      if (r.status !== 0) report.figs.push(`figs.tex compiled with errors: check the TikZ SVGs (${path.join(workSrc, 'build-figs', 'figs.log')})`);
      tikz.forEach((x, i) => {
        const q = run('pdftocairo', ['-svg', '-f', String(i + 1), '-l', String(i + 1), pdf, path.join(outFigs, x.out)]);
        if (q.status !== 0) report.figs.push(`${x.out}: pdftocairo failed`);
      });
    }
  }
  const dirs = [...(mainTex.slice(0, preambleEnd) + (cfg.macroFiles ?? []).map((m) => fs.readFileSync(path.join(workSrc, m), 'utf8')).join('\n'))
    .matchAll(/\\graphicspath\{((?:\{[^}]*\})+)\}/g)].flatMap((m) => [...m[1].matchAll(/\{([^}]*)\}/g)].map((d) => d[1]));
  for (const x of figures.filter((x) => x.kind === 'pdf')) {
    const candidates = ['', sectionsDir + '/', ...dirs].flatMap((d) => [x.file, `${x.file}.pdf`].map((n) => path.join(workSrc, d, n)));
    const file = candidates.find((c) => fs.existsSync(c) && fs.statSync(c).isFile());
    if (!file) { report.figs.push(`${x.out}: image ${x.file} not found`); continue; }
    if (/\.svg$/i.test(file)) fs.copyFileSync(file, path.join(outFigs, x.out));
    else if (/\.pdf$/i.test(file)) {
      if (run('pdftocairo', ['-svg', '-f', '1', '-l', '1', file, path.join(outFigs, x.out)]).status !== 0) report.figs.push(`${x.out}: pdftocairo failed on ${x.file}`);
    } else report.figs.push(`${x.out}: ${x.file} is not a PDF/SVG; convert it by hand`);
  }
  console.log(`  → ${figures.length} figures in public/notes/${id}/fig/`);
}

// ---------------------------------------------------------------- 6. report
if (!only) {
  const stale = fs.readdirSync(outNotes).filter((n) => n.endsWith('.md') && !written.has(n));
  if (stale.length) report.warnings.push(`not produced by this run (delete if they are old): ${stale.join(', ')}`);
}
const sections = [
  ['warnings', report.warnings],
  ['numbering differs from the PDF', report.numbers],
  ['unresolved references', report.refs],
  ['figures', report.figs],
  ['pandoc skipped (usually layout commands; check anything that is content)', report.pandoc],
];
let problems = 0;
console.log('\nreport');
for (const [title, items] of sections) {
  if (!items.length) continue;
  problems += items.length;
  console.log(`\n  ${title} (${items.length})`);
  for (const it of [...new Set(items)].slice(0, 80)) console.log(`   - ${it}`);
}
if (!problems) console.log('  nothing to report');
console.log('\nnext: npm run build, then grep -c katex-error over dist/ (see docs/NOTES_WORKFLOW.md)');
