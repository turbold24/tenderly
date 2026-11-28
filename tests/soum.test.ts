import { describe, expect, it } from "vitest";
import { khorooLine } from "@/lib/khoroo-line";
import { soumLabel, soumsFromName } from "@/lib/soum";

describe("soumsFromName", () => {
  it("reads the soum a project's name mentions, in any case form", () => {
    expect(soumsFromName("Архангай аймаг, Тариат сум, сургуулийн барилгын засварын ажил")).toEqual(["Тариат"]);
    expect(soumsFromName("Хархорин сумын цэцэрлэгийн өргөтгөл")).toEqual(["Хархорин"]);
    expect(soumsFromName("Гэрэлтүүлгийн ажил (Сүхбаатар аймаг, Баруун-Урт сум)")).toEqual(["Баруун-Урт"]);
    expect(soumsFromName("Их-Уул суманд худаг гаргах")).toEqual(["Их-Уул"]);
  });

  it("reads several, once each, in the order written", () => {
    expect(soumsFromName("Тариат сум, Хангай сум, Тариат сумын авто зам")).toEqual(["Тариат", "Хангай"]);
  });

  it("reads nothing from a name without one", () => {
    expect(soumsFromName("Архангай аймгийн нэгдсэн эмнэлгийн тоног төхөөрөмж")).toEqual([]);
    // "сумын" as part of another word, or a lower-case word before it, is not a soum's name.
    expect(soumsFromName("нийт сумын төсөв")).toEqual([]);
    expect(soumsFromName("Баянзүрх дүүрэг, 4 дүгээр хороо")).toEqual([]);
  });

  it("labels a soum and lists a project's soums in one line", () => {
    expect(soumLabel("Тариат")).toBe("Тариат сум");
    const soums = ["Тариат", "Хангай"].map((s) => ({ name: soumLabel(s) }));
    expect(khorooLine({ khoroos: soums, khorooFromName: true }, "Сум: Тодорхойгүй")).toBe("Тариат сум, Хангай сум");
    expect(khorooLine({ khoroos: [], khorooFromName: true }, "Сум: Тодорхойгүй")).toBe("Сум: Тодорхойгүй");
    // A district's khoroos keep their short form.
    expect(khorooLine({ khoroos: [{ name: "8-р хороо" }, { name: "12-р хороо" }], khorooFromName: true }, "-")).toBe("8, 12-р хороо");
  });
});
