/**
 * Library topic page ([note].astro): reading level, current section, folded proofs.
 *
 * - Reading level: the buttons in the page head set `level-summary | level-full | level-proofs`
 *   on the <article>; notes.css hides what the level leaves out. "With proofs" also opens every
 *   proof (<details>), and leaving it closes them again. Saved in localStorage like the theme.
 *   Without JS the selector is hidden and the page reads as "full", proofs closed.
 * - Current section: an IntersectionObserver marks the contents link of the section being read
 *   (aria-current), and writes its title in the sticky bar used below 1100px.
 * - A link to something inside a closed proof opens that proof first.
 */

type Level = 'summary' | 'full' | 'proofs';
const LEVELS: Level[] = ['summary', 'full', 'proofs'];
const KEY = 'noteLevel';

const body = document.querySelector<HTMLElement>('[data-note-body]');

if (body) {
  // ---------------------------------------------------------------- reading level
  const buttons = document.querySelectorAll<HTMLButtonElement>('[data-note-level] [data-level]');
  const proofs = () => body.querySelectorAll<HTMLDetailsElement>('details.nb-proof');

  const setLevel = (level: Level, save: boolean) => {
    const was = LEVELS.find((l) => body.classList.contains(`level-${l}`));
    body.classList.remove(...LEVELS.map((l) => `level-${l}`));
    body.classList.add(`level-${level}`);
    buttons.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.level === level)));
    if (level === 'proofs') proofs().forEach((d) => (d.open = true));
    else if (was === 'proofs') proofs().forEach((d) => (d.open = false));
    if (save) {
      try {
        localStorage.setItem(KEY, level);
      } catch {
        // storage blocked: the level still applies to this page
      }
    }
  };

  let saved: string | null = null;
  try {
    saved = localStorage.getItem(KEY);
  } catch {
    // storage blocked
  }
  if (saved && (LEVELS as string[]).includes(saved) && saved !== 'full') setLevel(saved as Level, false);
  buttons.forEach((b) => b.addEventListener('click', () => setLevel(b.dataset.level as Level, true)));

  // ---------------------------------------------------------------- links into closed proofs
  const revealTarget = () => {
    const id = decodeURIComponent(location.hash.slice(1));
    const target = id ? document.getElementById(id) : null;
    if (!target || !body.contains(target)) return;
    // the summary level hides most of the text: switch to "full" so the target is visible
    if (body.classList.contains('level-summary') && target.offsetParent === null) setLevel('full', true);
    let d = target.closest('details');
    let opened = false;
    while (d) {
      if (!d.open) {
        d.open = true;
        opened = true;
      }
      d = d.parentElement?.closest('details') ?? null;
    }
    if (opened) target.scrollIntoView();
  };
  revealTarget();
  window.addEventListener('hashchange', revealTarget);

  // ---------------------------------------------------------------- current section
  const headings = [...body.querySelectorAll<HTMLElement>('h2[id]')];
  const links = [...document.querySelectorAll<HTMLAnchorElement>('[data-note-toc] a, [data-note-tocbar] a')];
  const bar = document.querySelector<HTMLDetailsElement>('[data-note-tocbar]');
  const barLabel = bar?.querySelector<HTMLElement>('[data-toc-current]');
  const barDefault = barLabel?.textContent ?? '';
  let current: string | null = null;

  const update = () => {
    // the section being read: the last heading above 35% of the viewport
    const line = window.innerHeight * 0.35;
    let active: HTMLElement | undefined;
    for (const h of headings) {
      if (h.getBoundingClientRect().top <= line) active = h;
      else break;
    }
    const id = active?.id ?? null;
    if (id === current) return;
    current = id;
    for (const a of links) {
      // ids keep accents ("método-de-newton"); a.hash comes back percent-encoded
      if (decodeURIComponent(a.hash.slice(1)) === id) a.setAttribute('aria-current', 'location');
      else a.removeAttribute('aria-current');
    }
    if (barLabel) barLabel.textContent = active ? active.textContent?.trim() ?? barDefault : barDefault;
  };

  if (headings.length && links.length) {
    // fires whenever a heading crosses the 35% line; update() then works out which one is current
    const io = new IntersectionObserver(update, { rootMargin: '0px 0px -65% 0px' });
    headings.forEach((h) => io.observe(h));
    update();
  }

  // picking a section in the bar closes it
  bar?.addEventListener('click', (e) => {
    if ((e.target as HTMLElement).closest('a')) bar.open = false;
  });
}
