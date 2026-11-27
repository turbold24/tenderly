import { describe, expect, it } from "vitest";
import { CATEGORY_LABELS, PROJECT_CATEGORIES, categoryFromName } from "@/lib/project-category";

describe("categoryFromName", () => {
  it.each([
    ["Баянзүрх дүүрэг, 10 дугаар хороо, 0.504 км авто замын ажил", "road"],
    ["Явган зам, засвар шинэчлэлтийн ажил (Улаанбаатар хот, Баянзүрх дүүрэг, 5 дугаар хороо)", "road"],
    ["Баянзүрх дүүргийн 11 дүгээр хороо, автобусны буудлын тохижилтын ажил", "road"],
    ["Дэд бүтцийн ажил (Улаанбаатар хот, Баянзүрх дүүрэг, 30 дугаар хороо)", "infrastructure"],
    ["Гэрэлтүүлгийн ажил (Улаанбаатар хот, Баянзүрх дүүрэг, 17, 32, 34 дүгээр хороо)", "infrastructure"],
    ["142 дугаар сургуулийн дулааны шугам угсралтын ажил", "infrastructure"],
    ["Камержуулалтын ажил (Улаанбаатар хот, Баянзүрх дүүрэг)", "infrastructure"],
    ["Тохижилтын ажил (Улаанбаатар хот, Баянзүрх дүүрэг, 11 дүгээр хороо)", "landscaping"],
    ["Тохижилт, ногоон байгууламжийн ажил (Улаанбаатар хот, Баянзүрх дүүрэг, 22 дугаар хороо)", "landscaping"],
    ["Дээвэр засварын ажил (Улаанбаатар хот, Баянзүрх дүүрэг, 43 дугаар хороо)", "building"],
    ["Барилгын хүзүүвч хийх ажил (Улаанбаатар хот, Баянзүрх дүүрэг, 22 дугаар хороо)", "building"],
    ["Нийтийн эзэмшлийн орон сууцны гадна фасадын ажил", "building"],
    ["Хороодод шаардлагатай тоног төхөөрөмж худалдан авах (Улаанбаатар хот, Баянзүрх дүүрэг)", "equipment"],
    ["Гачуурт эрүүл мэндийн төвд шаардлагатай тоног төхөөрөмж нийлүүлэлтийн ажил", "equipment"],
    ["Улиастайн амны хэсэгчилсэн ерөнхий төлөвлөгөө (Улаанбаатар хот, Баянзүрх дүүрэг)", "design"],
    ["Дүүргийн орон нутгийн хөгжлийн сангийн хөрөнгө оруулалтаар хэрэгжүүлэх зураг төсвийн ажил", "design"],
    ["Нэр нь юу ч хэлэхгүй ажил", "other"],
  ])("%s → %s", (name, category) => {
    expect(categoryFromName(name)).toBe(category);
  });

  it("does not take an organisation's name for the kind of work", () => {
    // "Замын цагдаа" is who the equipment is for, not a road.
    expect(categoryFromName("Баянзүрх дүүргийн Замын цагдаагийн хэлтэст шаардлагатай тоног төхөөрөмж худалдан авах")).toBe("equipment");
    // "зам засвар, арчлалт" is the company's name; the work is its factory building.
    expect(
      categoryFromName("Улаанбаатар зам засвар, арчлалт ОНӨААТҮГ-ын асфальт бетоны үйлдвэрийн барилга, тоног төхөөрөмж нийлүүлэлтийн ажил"),
    ).toBe("building");
  });

  it("puts a name that mixes two kinds in the earlier rule's category", () => {
    expect(categoryFromName("Авто зам засвар, шинэчлэлтийн болон тохижилтын ажил")).toBe("road");
    expect(categoryFromName("Насан туршийн хөгжлийн төвийн барилгын гадна шугам сүлжээний ажил")).toBe("infrastructure");
    expect(categoryFromName("Хөгжлийн бэрхшээлтэй иргэдийн хөгжлийн төвийн барилга, спорт заал, тохижилтын ажил")).toBe("building");
    expect(categoryFromName("Шижир ОНӨААТҮГ-ын засвар болон шаардлагатай тоног төхөөрөмж нийлүүлэлтийн ажил")).toBe("building");
    // A lift is fitted into a building; "цахилгаан" alone is not a network.
    expect(categoryFromName("55 дугаар сургуулийн цахилгаан шат суурилуулах ажил")).toBe("building");
  });

  it("has a label for every category", () => {
    for (const c of PROJECT_CATEGORIES) expect(CATEGORY_LABELS[c.key]).toBe(c.label);
  });
});
