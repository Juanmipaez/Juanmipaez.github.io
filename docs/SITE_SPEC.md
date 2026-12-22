# Site spec & roadmap

## Goal
A simple, techy personal site with a bit of math, where people can find things in a few seconds.
It covers three things: **projects** (in progress and finished), a **library** of course notes (written in LaTeX) and **about/contact**.

## Site map
```
/                         hero (terminal intro → animation) · featured projects · library subjects with notes (rows)
/projects                 grouped: building now / finished / archive
/projects/[slug]          title, summary, status, stack, my part, links; body = README-style write-up
/library                  subjects grouped by area (mathematics / computer science), note counts
/library/[subject]        full-notebook pdf, topic cards (number, subtopics, theorem/example counts, min read)
/library/[subject]/[note] one topic: contents | body | margin ideas (≥ 1100px), folded proofs, reading level
                          (summary / full / with proofs), ← prev / next →, pdf link
/about                    bio, experience, education, CV (EN/ES), contact
/404                      "no such file or directory"
(later) /writing          blog posts, once 2–3 exist
```
Every page exists in English (default, at the paths above) and Spanish (same paths under `/es`).
At 900px and below, the navigation and social links fold into a ☰ menu panel; search and the theme toggle stay in the bar.
Navigation: `proyectos · biblioteca · sobre mí` (English: `projects · library · about`), GitHub/LinkedIn icons, ⌘K search, a plain mono `ES`/`EN` link to the same page in the other language, and a theme toggle. At 900px and below the links (and the language link) fold into the ☰ panel.
The footer on every page has GitHub, LinkedIn, CV (in the page's language, downloads on click) and email.

## Hero
- On load, a small terminal card types a command (~1 s), prints `[ok] …`, then dissolves into a canvas.
- **01 · torus → möbius:** a torus twists into a Möbius strip. Its two boundary curves are highlighted (green and orange), and a bead travels the centre line. The surface spins around its own axis and rocks gently. Drag to orbit; **morph ↔** toggles back and forth.
- **02 · ascii torus:** a rotating torus, wireframe on the left of a scanline and z-buffered ASCII shading on the right. **sweep / split** switches between an automatic sweep and a cursor-controlled split.
- **replay ↻** re-runs the intro. Rendering pauses off-screen. With reduced motion, there's no intro and no auto-motion.

## Content model
See `src/content.config.ts`. Key fields:
- projects: `title, summary, status, stack[], role, team, repo, demo, featured, order` (English)
- projectsEs: `summary, role` + body (Spanish translation, same id)
- subjects: `title, titleEn, area, language, description, descriptionEn, order, pdf, semester`
- notes: `title, titleEn, titleEs, subject→subjects, order, part, topics[], topicsEn[], topicsEs[], summary, language, semester, pdf, tex, updated, draft` (generated from the .tex, see `docs/NOTES_WORKFLOW.md`)

## Roadmap (suggested order of tasks for Claude Code)
1. **Repo + deploy.** Create the GitHub repo (`Juanmipaez/juanmipaez.github.io` gives the cleanest URL), push, enable Pages → GitHub Actions, confirm the site is live. Verify the action versions in `deploy.yml` are current.
2. **CV.** Add the two CV PDFs to `public/cv/`.
3. **Library.** ~~Infrastructure~~ done: `scripts/notes/import.mjs` turns a notebook into a full PDF + one KaTeX page per topic (`docs/NOTES_WORKFLOW.md`). One branch per subject, in this order: analisis-numerico → programacion-no-lineal → criptografia → computacion-paralela. Álgebra Lineal (the tutoring guide isn't published) and Teoría de Grafos stay listed with no notes.
4. **Library, later.** Consider Pagefind for full-text search across notes.
5. **Projects.** As each project is finished, fill in its page (what, my part, how to run, results with real numbers and a chart) and set `status: done`.
6. **Polish.** Generate an OG image, add a sitemap (`@astrojs/sitemap`), check Lighthouse scores. ~~Mobile header~~ done: ☰ menu at ≤ 900px.
7. **Domain.** Claim it through the GitHub Student Pack, set `site` in `astro.config.mjs`, add `public/CNAME`, and update the links on LinkedIn, GitHub and the CVs.
8. **Writing** (optional), once there are 2–3 posts.

## Known open items
- Spanish translations of projects/bio are Claude drafts → Juanmi reviews. Official Spanish name of the TA role ("monitor"?) → TODO.
- `budget` project: stack and repo link unknown → TODO.
- KNN_Parallel: description and results → TODO.
- Wompi integration (Fundación Tiempo de Paz) could be a strong project, but only with the client's OK.
- Teoría de Grafos: no .tex notes found yet.
