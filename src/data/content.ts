// Small helpers so every page sorts, counts and translates content the same way.
import { getCollection, render, type CollectionEntry } from 'astro:content';
import { href, useT, type Lang } from '../i18n';

const statusRank = { building: 0, done: 1, archived: 2 } as const;

export async function getProjects() {
  const all = await getCollection('projects');
  return all.sort((a, b) => a.data.order - b.data.order || statusRank[a.data.status] - statusRank[b.data.status]);
}

export async function getSubjects() {
  const all = await getCollection('subjects');
  return all.sort((a, b) => a.data.order - b.data.order);
}

/** Published notes, sorted by subject and then by topic number. */
export async function getNotes() {
  const all = await getCollection('notes', ({ data }) => !data.draft);
  return all.sort(
    (a, b) => a.data.subject.id.localeCompare(b.data.subject.id) || a.data.order - b.data.order || a.id.localeCompare(b.id)
  );
}

/** The topics before and after this one in the same subject (for ← / → links). */
export async function noteNeighbors(note: CollectionEntry<'notes'>) {
  const siblings = (await getNotes()).filter((n) => n.data.subject.id === note.data.subject.id);
  const i = siblings.findIndex((n) => n.id === note.id);
  return { prev: i > 0 ? siblings[i - 1] : undefined, next: i >= 0 ? siblings[i + 1] : undefined };
}

/**
 * Notes link to each other with root paths ("/library/<subject>/<note>#label"), which are
 * the default-language URLs. On the other language's pages, point them at that language.
 */
export function localizeHtml(html: string, lang: Lang) {
  const prefix = href(lang, '/library/');
  return prefix === '/library/' ? html : html.replaceAll('href="/library/', `href="${prefix}`);
}

export function noteSlug(note: CollectionEntry<'notes'>) {
  return note.id.split('/').pop()!;
}

export async function noteCounts() {
  const notes = await getNotes();
  const counts: Record<string, number> = {};
  for (const n of notes) counts[n.data.subject.id] = (counts[n.data.subject.id] ?? 0) + 1;
  return counts;
}

// ---------- translation helpers ----------

/** Project text in the given language. Falls back to English if there's no Spanish file. */
export async function projectText(project: CollectionEntry<'projects'>, lang: Lang) {
  const es = lang === 'es' ? (await getCollection('projectsEs')).find((p) => p.id === project.id) : undefined;
  return {
    title: project.data.title, // names stay in English
    summary: es?.data.summary ?? project.data.summary,
    role: es ? es.data.role : project.data.role,
    translated: lang === 'en' || Boolean(es),
    entry: es ?? project, // render() this for the body
  };
}

export async function renderProject(project: CollectionEntry<'projects'>, lang: Lang) {
  const { entry } = await projectText(project, lang);
  return render(entry);
}

/** Subject name in the given language, plus the name in the other language as a subtitle. */
export function subjectText(subject: CollectionEntry<'subjects'>, lang: Lang) {
  const { title, titleEn, description, descriptionEn } = subject.data;
  return lang === 'en'
    ? { title: titleEn ?? title, sub: titleEn ? title : undefined, description: descriptionEn ?? description }
    : { title, sub: titleEn, description };
}

/** Note title/topics/part/summary in the given language. The body stays in the note's own language. */
export function noteText(note: CollectionEntry<'notes'>, lang: Lang) {
  const d = note.data;
  if (lang === d.language) return { title: d.title, topics: d.topics, part: d.part, summary: d.summary };
  return lang === 'en'
    ? { title: d.titleEn ?? d.title, topics: d.topicsEn ?? d.topics, part: d.partEn ?? d.part, summary: d.summaryEn ?? d.summary }
    : { title: d.titleEs ?? d.title, topics: d.topicsEs ?? d.topics, part: d.partEs ?? d.part, summary: d.summaryEs ?? d.summary };
}

/**
 * A subject's book, split for display: "D. Kincaid y W. Cheney" / title / "3.ª ed., AMS, 2002".
 * The title is returned apart so the page can set it in italics.
 */
export function bookText(book: CollectionEntry<'subjects'>['data']['references'][number], lang: Lang) {
  const t = useT(lang);
  const { authors, title, edition, publisher, year } = book;
  const names = authors.length > 1 ? `${authors.slice(0, -1).join(', ')} ${t('library.and')} ${authors.at(-1)}` : authors.join('');
  // ordinal: "3.ª" in Spanish, "3rd" in English
  const nth = (n: number) =>
    lang === 'es' ? `${n}.ª` : `${n}${n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th'}`;
  const rest = [edition && `${nth(edition)} ${t('library.edition')}`, publisher, year].filter(Boolean).join(', ');
  return { authors: names, title, rest };
}

/** "02" for topic 2: the number shown before a topic's title. */
export function topicNumber(note: CollectionEntry<'notes'>) {
  return String(note.data.order).padStart(2, '0');
}

// ---------- library: numbers computed from the notes themselves ----------

/** Reading speed used for "N min read". A plain assumption, not a measurement. */
const WORDS_PER_MINUTE = 200;

/**
 * What a topic contains, counted from its generated Markdown at build time:
 * theorem boxes (`nb-teorema`), example boxes (`nb-ejemplo`) and reading minutes.
 * Words are counted in the text only: math, HTML tags and link targets are left out.
 */
export function noteStats(note: CollectionEntry<'notes'>) {
  const body = note.body ?? '';
  const count = (cls: string) => (body.match(new RegExp(`class="[^"]*\\b${cls}\\b`, 'g')) ?? []).length;
  const text = body
    .replace(/\$\$[\s\S]*?\$\$/g, ' ')
    .replace(/\$[^$\n]+\$/g, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\]\([^)]*\)/g, ']');
  const words = (text.match(/\p{L}[\p{L}\p{N}'’-]*/gu) ?? []).length;
  return {
    theorems: count('nb-teorema'),
    examples: count('nb-ejemplo'),
    words,
    minutes: Math.max(1, Math.round(words / WORDS_PER_MINUTE)),
  };
}

/** "3.2" for the second h2 of topic 3: the same number the subsection has in the notebook. */
export function sectionNumber(note: CollectionEntry<'notes'>, index: number) {
  return `${note.data.order}.${index + 1}`;
}

/** Puts "§3.2" in front of every h2 of a rendered topic (in order, like LaTeX's \subsection). */
export function numberHeadings(html: string, note: CollectionEntry<'notes'>) {
  let i = 0;
  return html.replace(/<h2([^>]*)>/g, (_, attrs) => `<h2${attrs}><span class="h-num">§${sectionNumber(note, i++)}</span> `);
}
