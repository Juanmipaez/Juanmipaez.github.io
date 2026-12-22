# Redesign brief: "academic paper, clearly built by a developer"

Written 2026-12-22 from a design review in chat. Read `CLAUDE.md` and `docs/SITE_SPEC.md` first: every rule there still applies (never invent facts, Juanmi commits himself, colors only from `tokens.css`, both languages, 390px mobile, contrast ≥ 4.5:1 in both themes, no new JS libraries).

## Goal
Keep the identity: warm paper, Source Serif 4 + JetBrains Mono, green + burnt-orange accents, the torus → Möbius figure, the terminal theme. **No redesign from scratch.** Two things change:
1. **Editorial restraint.** Fewer boxes, fewer labels and less repetition, so the page reads like a well-set paper.
2. **Developer evidence.** Add code-world signals (repos, commands, square tags, activity dates) on top of the paper look, so a recruiter sees a software developer, not only a student archive.

Rule of thumb: **serif carries the prose and the academic side; mono carries the metadata and the developer side.** Don't let mono spread into body text (paper theme only; the terminal theme stays all-mono).

## Work plan
Do it on a feature branch Juanmi creates (e.g. `feat/redesign`), in this order. Run `npm run dev` and look at every step on desktop (~1440×900) and at 390px, in both themes, and in `/es`. `npm run build` must pass before handing back. Show the diff and suggest a commit message per step; don't commit.

### 1. Homepage cleanup
- **Delete the "now" section** (decided). Remove it from `src/pages/[...lang]/index.astro`, the `now` export in `src/data/site.ts`, `home.now` / `home.nowDate` in `src/i18n/ui.ts`, and the `.now-list` styles in `src/styles/components/cards.css`.
- **Library on the homepage becomes rows, not cards:** only subjects that have notes (count > 0), one row each: English title on the left; `math · 8 topics` in mono on the right. No second-language subtitle on the homepage. Reuse `.rows` / `.row`. Subjects with no notes ("soon") stay only on `/library`.
- Target: on a 1440×900 laptop, the hero plus all three project rows are visible without scrolling (the mockup reached ~760px for the bottom of the projects list).

### 2. Header and language switch
- **Remove "writing (soon)"** from the nav (`nav` in `src/data/site.ts`). Keep the `nav.writing` strings for later; the `.nav-soon` styles can go.
- **Move ES/EN into the header**, as a plain mono text link to the other language, placed after search and before the theme toggle (and inside the ☰ panel on mobile). Remove the floating bottom-right `LangSwitch` (it covers content on phones). Keep `hreflang`, `lang` and the `lang-switch.ts` behavior (remembering the choice), moving whatever is still needed.
- Keep the header text-only on one baseline.

### 3. Hero
- Add a **CV link** to `.hero-links`, after "about & contact": `cv (pdf) ↓` in the page's language, using `site.cv[lang]` and the same `download` attribute as the footer. New UI string in both languages.
- **Quiet the figure, like a textbook figure.** Replace the two mode buttons, "drag to rotate" and the replay button under the canvas with **one caption line** in muted mono:
  `fig. 1   torus → möbius · ascii torus          morph ↔   replay ↻`
  The active mode is ink-colored with a thin accent underline; the inactive one is muted; all of them are real `<button>`s that brighten on hover/focus. Remove the HUD's boxed caption chip over the canvas; the action button (morph ↔ / sweep ↔ split) moves into the caption line.
- **Don't break `src/scripts/hero.ts`.** It looks up `[data-stage]`, `canvas`, `[data-term]` and its children, `[data-hud]`, `[data-caption]`, `[data-action]`, `[data-replay]` and `[data-mode]` buttons (it uses `[data-caption]` for the live `m = 0.00 · torus …` text and toggles `.visible` on the HUD). Keep those hooks (move the elements, keep the attributes) or update the script in the same step. Keep the tablist semantics (`role="tab"`, `aria-selected`) for the mode buttons.
- The terminal intro, both modes, auto-cycling and reduced-motion behavior stay as they are.

### 4. Developer signals on projects
- **Square tags.** Status chips and any tags: `border-radius: 2px` (not pills), mono, same colors. Applies site-wide (`rows.css`).
- **Repo line under each project title** (`ProjectRow.astro`): when the project has `repo`, show its path in small muted mono, e.g. `github.com/Juanmipaez/KNN_Parallel ↗`, linking to it. No repo → no line. Never invent a repo URL.
- **Activity date.** Add an optional `updated` date to the projects schema (`src/content.config.ts`), shown on the row's right as `updated dec 2026` (localized month). Only shown when set; Juanmi fills the dates.
- **Project titles.** `KNN_Parallel` is inconsistent with the other titles. TODO(juanmi): pick the display title (e.g. "Parallel KNN") and the repo name; don't rename anything on GitHub.
- **Section labels.** Use one convention for homepage section titles. Proposal: `~/projects`, `~/library` (terminal path, since the serif already carries the academic side). TODO(juanmi): confirm before applying; the alternative is `§1 projects`, `§2 library`.

### 5. Project pages read like a good README
In `src/pages/[...lang]/projects/[slug].astro` and the prose styles:
- **Hide unfinished sections.** Visitors currently see "TODO" (e.g. Budget's "Status: TODO"). A body section whose content is only a `TODO…` line must not render. Simplest: remove those lines from the Markdown and keep the reminders as `<!-- TODO(juanmi): … -->` comments; or filter them at render time. Check both `projects/` and `projects-es/`.
- **Code blocks** get a proper style that fits the paper theme: `--figBg` background, 1px `--rule` border, 2px corners, mono 13px, horizontal scroll on mobile, and a small **copy button** (real `<button>`, `aria-label`, small vanilla script in `src/scripts/`, no library). Used for "how to run" commands and code excerpts.
- **Figures** in project write-ups use a caption style matching the notes (`Fig. 1 — …`).
- The structure stays: *What it is*, *My part*, *How to run*, *Results*. Content is Juanmi's to fill; don't write results or numbers.

### 6. Typography and color hygiene
- Orange (`--accent2`) only for **status** (chips like `building`). Card kickers and other small labels go muted ink, so orange keeps meaning something.
- Muted text and rules on paper: prefer `color-mix` of `--ink` with transparency over new flat grays, and re-check 4.5:1 contrast for `--muted` text on `--bg` and `--figBg`.
- Prose measure 60–70ch; no shadows except the terminal intro card; transitions 120–200ms, no scroll-reveal animations.

### 7. Polish (separate small PRs)
- `@astrojs/sitemap` + `public/robots.txt` (ask before adding the dependency, per CLAUDE.md).
- An Open Graph image (static, generated once) and `og:image`, `og:url`, `twitter:card` tags in `Base.astro`.
- Check the theme toggle and search on touch devices; hide the `⌘K` hint where there's no keyboard (e.g. `(hover: none)`).

## Not now
- **CV files:** `public/cv/` is untracked, so the live CV links return 404. Juanmi is making a new CV without the phone number; he adds it himself with the same file names (`CV_JuanPaez_en.pdf`, `CV_JuanPaez_es.pdf`). Don't commit the current PDFs.
- Bio wording, target roles and availability: Juanmi will write these later. Don't change `site.bio` or the hero lead text.
- Project content, metrics, statuses: only from Juanmi.
