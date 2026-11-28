/**
 * Mongolia's 21 aimags and the capital: the units the home page's map shows.
 * `slug` is the unit's name in Latin letters, for addresses and for the
 * outlines in lib/geo/mongolia-provinces.json. `centre` is the aimag's
 * administrative centre; the capital has none.
 *
 * A project belongs to one of the capital's districts or to an aimag
 * (lib/districts.ts lists both as units); `code` is what its ID starts with.
 */
export type Province = {
  slug: string;
  /** The prefix of an aimag's project IDs (ARK-2026-001). The capital has none: its projects carry a district's code. */
  code: string | null;
  /** The aimag's name in two letters, as a district has its own ("БЗД"). */
  short: string | null;
  name: string;
  centre: string | null;
};

export const CAPITAL_SLUG = "ulaanbaatar";

export const PROVINCES: readonly Province[] = [
  { slug: "bayan-olgii", code: "BOL", short: "БӨ", name: "Баян-Өлгий", centre: "Өлгий" },
  { slug: "uvs", code: "UVS", short: "УВ", name: "Увс", centre: "Улаангом" },
  { slug: "zavkhan", code: "ZAV", short: "ЗА", name: "Завхан", centre: "Улиастай" },
  { slug: "khovd", code: "KHO", short: "ХО", name: "Ховд", centre: "Ховд" },
  { slug: "govi-altai", code: "GAL", short: "ГА", name: "Говь-Алтай", centre: "Алтай" },
  { slug: "bayankhongor", code: "BKH", short: "БХ", name: "Баянхонгор", centre: "Баянхонгор" },
  { slug: "arkhangai", code: "ARK", short: "АР", name: "Архангай", centre: "Цэцэрлэг" },
  { slug: "khovsgol", code: "KHV", short: "ХӨ", name: "Хөвсгөл", centre: "Мөрөн" },
  { slug: "bulgan", code: "BUL", short: "БУ", name: "Булган", centre: "Булган" },
  { slug: "ovorkhangai", code: "OVR", short: "ӨВ", name: "Өвөрхангай", centre: "Арвайхээр" },
  { slug: "tov", code: "TOV", short: "ТӨ", name: "Төв", centre: "Зуунмод" },
  { slug: "selenge", code: "SEL", short: "СЭ", name: "Сэлэнгэ", centre: "Сүхбаатар" },
  { slug: "darkhan-uul", code: "DAR", short: "ДА", name: "Дархан-Уул", centre: "Дархан" },
  { slug: "orkhon", code: "ORK", short: "ОР", name: "Орхон", centre: "Эрдэнэт" },
  { slug: CAPITAL_SLUG, code: null, short: null, name: "Улаанбаатар", centre: null },
  { slug: "dundgovi", code: "DUN", short: "ДУ", name: "Дундговь", centre: "Мандалговь" },
  { slug: "govisumber", code: "GSU", short: "ГС", name: "Говьсүмбэр", centre: "Чойр" },
  { slug: "dornogovi", code: "DOG", short: "ДГ", name: "Дорноговь", centre: "Сайншанд" },
  { slug: "omnogovi", code: "OMN", short: "ӨМ", name: "Өмнөговь", centre: "Даланзадгад" },
  { slug: "khentii", code: "KHE", short: "ХЭ", name: "Хэнтий", centre: "Чингис" },
  { slug: "dornod", code: "DOR", short: "ДО", name: "Дорнод", centre: "Чойбалсан" },
  { slug: "sukhbaatar", code: "SUK", short: "СҮ", name: "Сүхбаатар", centre: "Баруун-Урт" },
];

/** Where a province's overview lives. */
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
