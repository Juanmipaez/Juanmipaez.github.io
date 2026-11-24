// Languages: English is the default and lives at the root (/projects),
// Spanish lives under /es (/es/projects). URLs are the same in both languages;
// only the visible text changes.
//
// Pages live in src/pages/[...lang]/ and call `langPaths()` so one file builds
// both versions. UI strings are in ./ui.ts.

export const languages = ['es', 'en'] as const;
export type Lang = (typeof languages)[number];
export const defaultLang: Lang = 'en';

/** The `[...lang]` route param: undefined for English (root), 'es' for Spanish. */
export function langFromParam(param: string | undefined): Lang {
  return param === 'es' ? 'es' : 'en';
}

/** getStaticPaths entries for the `[...lang]` segment. */
export function langPaths() {
  return languages.map((l) => ({ params: { lang: l === defaultLang ? undefined : l } }));
}

/** Detects the language from a URL path, e.g. "/es/projects" -> "es". */
export function langFromPath(pathname: string): Lang {
  return /^\/es(\/|$)/.test(pathname) ? 'es' : 'en';
}

/** Builds a link in the given language: href('es', '/projects') -> '/es/projects'. */
export function href(lang: Lang, path: string): string {
  const p = path.startsWith('/') ? path : `/${path}`;
  if (lang === defaultLang) return p;
  return p === '/' ? `/${lang}` : `/${lang}${p}`;
}

/** Removes the language prefix: '/es/projects' -> '/projects'. */
export function stripLang(pathname: string): string {
  const rest = pathname.replace(/^\/es(?=\/|$)/, '');
  return rest === '' ? '/' : rest;
}

/** The same page in the other language. */
export function alternate(pathname: string, to: Lang): string {
  return href(to, stripLang(pathname));
}

export { ui, useT } from './ui';
