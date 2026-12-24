// Single source of truth for personal info and links.
// Edit here, and every page updates. Text that changes by language is { es, en }.
import type { Lang } from '../i18n';

type L10n = Record<Lang, string>;

export const site = {
  name: 'Juan Miguel Paez Tatis',
  short: 'juanmi paez',
  nickname: 'Juanmi',
  // Used in the browser tab title of the home page.
  tagline: {
    es: 'Ciencias de la Computación · UNAL',
    en: 'Computer Science · UNAL',
  } as L10n,
  description: {
    es: 'Juan Miguel Paez Tatis (Juanmi): estudiante de Ciencias de la Computación en la Universidad Nacional de Colombia (UNAL) y monitor de Álgebra Lineal.',
    en: 'Juan Miguel Paez Tatis (Juanmi): Computer Science student at Universidad Nacional de Colombia (UNAL) and Linear Algebra teaching assistant.',
  } as L10n,
  bio: {
    es: 'estudiante de Ciencias de la Computación en la Universidad Nacional de Colombia (UNAL), con grado previsto para febrero de 2028. Soy monitor de Álgebra Lineal y me interesan la computación paralela, la optimización y los datos.',
    en: 'a Computer Science student at Universidad Nacional de Colombia (UNAL), graduating in February 2028. I\'m a Linear Algebra teaching assistant, and I\'m most interested in parallel computing, optimization and data.',
  } as L10n,
  email: 'juan.paeztatis@gmail.com',
  links: {
    github: 'https://github.com/Juanmipaez',
    linkedin: 'https://www.linkedin.com/in/juanmiguelpaez/',
  },
  // TODO(cv): drop the PDFs in public/cv/ with these names.
  cv: {
    en: '/cv/CV_JuanPaez_en.pdf',
    es: '/cv/CV_JuanPaez_es.pdf',
  } as L10n,
};

// Paths are the same in both languages; labels come from src/i18n/ui.ts.
// (`nav.writing` strings stay in ui.ts for when /writing exists.)
export const nav = [
  { key: 'nav.projects', href: '/projects' },
  { key: 'nav.library', href: '/library' },
  { key: 'nav.about', href: '/about' },
] as const;

export const experience: { role: L10n; org: string; period: L10n; note?: L10n }[] = [
  {
    // TODO(juanmi): confirm the official Spanish title ("Monitor", "Estudiante auxiliar", …).
    role: { es: 'Monitor de Álgebra Lineal', en: 'Teaching Assistant, Linear Algebra' },
    org: 'Universidad Nacional de Colombia',
    period: { es: '2026 – actualidad', en: '2026 – present' },
  },
  {
    role: { es: 'Live Feed Analyst', en: 'Live Feed Analyst' },
    org: 'Genius Sports',
    period: { es: '2025', en: '2025' },
    note: {
      es: 'Datos en tiempo real de partidos de fútbol en vivo de todo el mundo.',
      en: 'Real-time data for live football matches worldwide.',
    },
  },
  {
    role: {
      es: 'Representante de servicio al cliente (cuenta de AT&T)',
      en: 'Customer Service Representative (AT&T account)',
    },
    org: 'Teleperformance',
    period: { es: '2024', en: '2024' },
    note: { es: 'Soporte en inglés para clientes de EE. UU.', en: 'Support for U.S. customers, in English.' },
  },
];

export const education: { degree: L10n; org: string; period: L10n; note?: L10n }[] = [
  {
    degree: { es: 'Pregrado en Ciencias de la Computación', en: 'B.S. Computer Science' },
    org: 'Universidad Nacional de Colombia (UNAL)',
    period: { es: '2023 – 2028 (previsto)', en: '2023 – 2028 (expected)' },
    note: {
      es: 'Exención total de matrícula por mérito durante 7 semestres consecutivos (2023-2 a 2026-2), otorgada cada semestre a los 15 mejores estudiantes de cada programa.',
      en: 'Full-tuition merit exemption for 7 consecutive semesters (2023-2 to 2026-2), awarded each semester to the top 15 students in each program.',
    },
  },
];
