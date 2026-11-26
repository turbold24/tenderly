import { defineArrayMember, defineField, defineType } from "sanity";

/** The site's district codes (src/lib/districts.ts in the web app). */
const DISTRICTS = [
  { value: "BZD", title: "Баянзүрх" },
  { value: "SBD", title: "Сүхбаатар" },
  { value: "CHD", title: "Чингэлтэй" },
  { value: "BGD", title: "Баянгол" },
  { value: "HUD", title: "Хан-Уул" },
  { value: "SHD", title: "Сонгинохайрхан" },
  { value: "ND", title: "Налайх" },
  { value: "BND", title: "Багануур" },
  { value: "BHD", title: "Багахангай" },
];

const LATIN: Record<string, string> = {
  а: "a", б: "b", в: "v", г: "g", д: "d", е: "ye", ё: "yo", ж: "j", з: "z", и: "i", й: "i",
  к: "k", л: "l", м: "m", н: "n", о: "o", ө: "u", п: "p", р: "r", с: "s", т: "t", у: "u",
  ү: "u", ф: "f", х: "kh", ц: "ts", ч: "ch", ш: "sh", щ: "sh", ъ: "", ы: "y", ь: "", э: "e",
  ю: "yu", я: "ya",
};

/** Addresses are Latin like the rest of the site: "Төсвийн тойм" → "tusviin-toim". */
function slugify(input: string): string {
  return Array.from(input.toLowerCase(), (ch) => LATIN[ch] ?? ch)
    .join("")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

/** Read aloud by screen readers and shown if the image fails to load. Required once an image is chosen. */
const altField = defineField({
  name: "alt",
  title: "Зургийн тайлбар (alt)",
  type: "string",
  description: "Зураг дээр юу байгааг нэг өгүүлбэрээр. Хараагүй уншигчид дэлгэц уншигчаар сонсоно.",
  validation: (rule) =>
    rule.custom((value, context) => {
      const parent = context.parent as { asset?: unknown } | undefined;
      return parent?.asset && !value ? "Зурагтай бол тайлбар заавал бичнэ" : true;
    }),
});

export const article = defineType({
  name: "article",
  title: "Нийтлэл",
  type: "document",
  fields: [
    defineField({ name: "title", title: "Гарчиг", type: "string", validation: (rule) => rule.required().max(120) }),
    defineField({
      name: "slug",
      title: "Хаяг",
      type: "slug",
      description: "Нийтлэлийн вэб хаягийн төгсгөл. Нийтэлсний дараа бүү өөрчил.",
      options: { source: "title", slugify },
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: "excerpt",
      title: "Товч агуулга",
      type: "text",
      rows: 3,
      description: "Жагсаалт болон хайлтын үр дүнд харагдана.",
      validation: (rule) => rule.required().max(240),
    }),
    defineField({
      name: "coverImage",
      title: "Нүүр зураг",
      type: "image",
      description: "Нийтлэлийн дээд хэсэг болон жагсаалтад 16:9 харьцаагаар харагдана. Заавал биш.",
      options: { hotspot: true },
      fields: [altField],
    }),
    defineField({ name: "publishedAt", title: "Нийтэлсэн огноо", type: "datetime", validation: (rule) => rule.required() }),
    defineField({ name: "author", title: "Зохиогч", type: "reference", to: [{ type: "author" }] }),
    defineField({
      name: "districtCode",
      title: "Дүүрэг",
      type: "string",
      description: "Нэг дүүргийн тухай бол сонгоно. Хот даяарх нийтлэлд хоосон үлдээнэ.",
      options: { list: DISTRICTS },
    }),
    defineField({
      name: "dataAsOf",
      title: "Өгөгдлийн огноо",
      type: "date",
      description: "Нийтлэл дэх тоонуудыг сайтын аль өдрийн өгөгдлөөс авсан.",
    }),
    defineField({
      name: "isFixture",
      title: "Жишээ нийтлэл (хиймэл оюунаар үүсгэсэн)",
      type: "boolean",
      description:
        "Асаалттай бол нийтлэл дээр «Жишээ нийтлэл» гэсэн тэмдэглэгээ гарч, хайлтын системд бүртгэгдэхгүй. Хүн бичсэн нийтлэлд унтраалттай байна.",
      initialValue: false,
    }),
    defineField({
      name: "body",
      title: "Агуулга",
      type: "array",
      validation: (rule) => rule.required(),
      of: [
        defineArrayMember({
          type: "block",
          styles: [
            { title: "Энгийн", value: "normal" },
            { title: "Гарчиг 2", value: "h2" },
            { title: "Гарчиг 3", value: "h3" },
            { title: "Ишлэл", value: "blockquote" },
          ],
          lists: [
            { title: "Цэгтэй", value: "bullet" },
            { title: "Дугаартай", value: "number" },
          ],
          marks: {
            decorators: [
              { title: "Тод", value: "strong" },
              { title: "Налуу", value: "em" },
            ],
            annotations: [
              defineArrayMember({
                name: "link",
                title: "Холбоос",
                type: "object",
                fields: [
                  defineField({
                    name: "href",
                    title: "Хаяг",
                    type: "string",
                    description: "Сайтын доторх хуудас бол / -ээр эхэлнэ (жишээ: /tusul/bzd-2026-001). Гадны бол https:// -ээр.",
                    validation: (rule) =>
                      rule.required().custom((value) => (!value || /^(\/(?!\/)|https?:\/\/)/.test(value) ? true : "/ эсвэл https:// -ээр эхэлнэ")),
                  }),
                ],
              }),
            ],
          },
        }),
        defineArrayMember({
          type: "image",
          title: "Зураг",
          options: { hotspot: true },
          fields: [altField, defineField({ name: "caption", title: "Зургийн доорх бичвэр", type: "string" })],
        }),
      ],
    }),
  ],
  orderings: [{ title: "Шинэ нь эхэндээ", name: "publishedDesc", by: [{ field: "publishedAt", direction: "desc" }] }],
  preview: {
    select: { title: "title", publishedAt: "publishedAt", isFixture: "isFixture", media: "coverImage" },
    prepare: ({ title, publishedAt, isFixture, media }) => ({
      title,
      media,
      subtitle: [publishedAt?.slice(0, 10), isFixture ? "Жишээ (AI)" : null].filter(Boolean).join(" · "),
    }),
  },
});
