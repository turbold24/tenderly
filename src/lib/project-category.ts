/**
 * What kind of work a project is, read from its name.
 *
 * The sheet has no category column for projects, so the only place the kind
 * of work appears is the name as the budget annex writes it ("… авто замын
 * ажил", "Дээвэр засварын ажил …"). categoryFromName reads exactly that: the
 * first rule below whose words the name contains gives the category, and a
 * name none of them matches is "Бусад". Like the khoroo read from a name
 * (lib/khoroo.ts), it is a way to browse the list only; no signal, index or
 * total uses it, and the pages say it was read from names.
 *
 * A name that mixes two kinds ("зам … болон тохижилтын ажил") takes the
 * earlier rule: a project is in one category, so the counts add up to the
 * number of projects.
 */

export const PROJECT_CATEGORIES = [
  { key: "road", label: "Зам, тээвэр" },
  { key: "infrastructure", label: "Инженерийн дэд бүтэц" },
  { key: "landscaping", label: "Тохижилт" },
  { key: "building", label: "Барилга, засвар" },
  { key: "equipment", label: "Тоног төхөөрөмж, бараа" },
  { key: "design", label: "Зураг төсөл, зөвлөх" },
  { key: "other", label: "Бусад" },
] as const;

export type ProjectCategory = (typeof PROJECT_CATEGORIES)[number]["key"];

/** The query parameter a link uses to preselect the project list's category filter. */
export const CATEGORY_PARAM = "angilal";

export const CATEGORY_LABELS = Object.fromEntries(PROJECT_CATEGORIES.map((c) => [c.key, c.label])) as Record<ProjectCategory, string>;

/**
 * In order; the first rule with a word the lower-cased name contains wins.
 * The order is what settles the mixed names, so each step says why it is there.
 */
const RULES: { category: ProjectCategory; words: string[] }[] = [
  // Plans, drawings and advice, whatever they are about.
  { category: "design", words: ["зөвлөх үйлчилгээ", "ерөнхий төлөвлөгөө", "зураг төсв", "зураг төсөл"] },
  // A purchase, before the place it is bought for ("… цагдаагийн хэлтэст … худалдан авах").
  { category: "equipment", words: ["худалдан авах"] },
  // The whole phrase, so an organisation's name ("Замын цагдаа", "зам засвар, арчлалт") is not a road.
  { category: "road", words: ["авто зам", "явган зам", "дугуйн зам", "автобусны буудл"] },
  // Networks, before the building they serve ("… төвийн барилгын гадна шугам сүлжээний ажил").
  {
    category: "infrastructure",
    words: ["шугам сүлжээ", "дэд бүтц", "дэд бүтэц", "гэрэлтүүл", "цахилгаан хангамж", "дулааны шугам", "ус зайлуулах", "камержуулалт"],
  },
  // A new building named beside its landscaping is a building.
  { category: "building", words: ["барилгын ажил", "барилга,"] },
  { category: "landscaping", words: ["тохижилт", "ногоон байгууламж"] },
  {
    category: "building",
    words: ["барилг", "засвар", "дээвэр", "дээвр", "фасад", "өргөтгөл", "өргөтгөх", "хүзүүвч", "өнгө сэргээх", "театр", "цахилгаан шат"],
  },
  // Supplied rather than bought, with no building work beside it.
  { category: "equipment", words: ["тоног төхөөрөмж", "бараа материал"] },
];

export function categoryFromName(name: string): ProjectCategory {
  const text = name.toLocaleLowerCase("mn");
  return RULES.find((rule) => rule.words.some((word) => text.includes(word)))?.category ?? "other";
}
