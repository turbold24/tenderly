/**
 * Mongolia's 21 aimags and the capital: the units the home page's map shows.
 * `slug` is the unit's name in Latin letters, for addresses and for the
 * outlines in lib/geo/mongolia-provinces.json. `centre` is the aimag's
 * administrative centre; the capital has none.
 *
 * Only the capital has pages so far: its districts are the ones in
 * lib/districts.ts, so every project on the site belongs to it.
 */
export type Province = { slug: string; name: string; centre: string | null };

export const CAPITAL_SLUG = "ulaanbaatar";

export const PROVINCES: readonly Province[] = [
  { slug: "bayan-olgii", name: "Баян-Өлгий", centre: "Өлгий" },
  { slug: "uvs", name: "Увс", centre: "Улаангом" },
  { slug: "zavkhan", name: "Завхан", centre: "Улиастай" },
  { slug: "khovd", name: "Ховд", centre: "Ховд" },
  { slug: "govi-altai", name: "Говь-Алтай", centre: "Алтай" },
  { slug: "bayankhongor", name: "Баянхонгор", centre: "Баянхонгор" },
  { slug: "arkhangai", name: "Архангай", centre: "Цэцэрлэг" },
  { slug: "khovsgol", name: "Хөвсгөл", centre: "Мөрөн" },
  { slug: "bulgan", name: "Булган", centre: "Булган" },
  { slug: "ovorkhangai", name: "Өвөрхангай", centre: "Арвайхээр" },
  { slug: "tov", name: "Төв", centre: "Зуунмод" },
  { slug: "selenge", name: "Сэлэнгэ", centre: "Сүхбаатар" },
  { slug: "darkhan-uul", name: "Дархан-Уул", centre: "Дархан" },
  { slug: "orkhon", name: "Орхон", centre: "Эрдэнэт" },
  { slug: CAPITAL_SLUG, name: "Улаанбаатар", centre: null },
  { slug: "dundgovi", name: "Дундговь", centre: "Мандалговь" },
  { slug: "govisumber", name: "Говьсүмбэр", centre: "Чойр" },
  { slug: "dornogovi", name: "Дорноговь", centre: "Сайншанд" },
  { slug: "omnogovi", name: "Өмнөговь", centre: "Даланзадгад" },
  { slug: "khentii", name: "Хэнтий", centre: "Чингис" },
  { slug: "dornod", name: "Дорнод", centre: "Чойбалсан" },
  { slug: "sukhbaatar", name: "Сүхбаатар", centre: "Баруун-Урт" },
];

/** Where a province's overview lives. Only the capital's exists so far. */
export function provincePath(slug: string): string {
  return `/aimag/${slug}`;
}

/** The capital's overview: the city-wide start page, one level under the national home. */
export const CITY_PATH = provincePath(CAPITAL_SLUG);

/** "Баян-Өлгий аймаг", or "Улаанбаатар хот" for the capital. */
export function provinceLabel(p: Province): string {
  return p.slug === CAPITAL_SLUG ? `${p.name} хот` : `${p.name} аймаг`;
}

/** The same in the genitive: "Баян-Өлгий аймгийн", "Улаанбаатар хотын". */
export function provinceGenitive(p: Province): string {
  return p.slug === CAPITAL_SLUG ? `${p.name} хотын` : `${p.name} аймгийн`;
}
