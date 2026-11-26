import { defineField, defineType } from "sanity";

/** Who wrote an article. Sample articles have no author: they carry the AI label instead. */
export const author = defineType({
  name: "author",
  title: "Зохиогч",
  type: "document",
  fields: [
    defineField({ name: "name", title: "Нэр", type: "string", validation: (rule) => rule.required() }),
    defineField({ name: "role", title: "Албан тушаал", type: "string" }),
  ],
  preview: { select: { title: "name", subtitle: "role" } },
});
