/**
 * The text of a request for information about one fired signal, ready to
 * copy and send. Pure: the page passes the signal's wording and its source
 * documents, and the reader fills in the addressee and their own name.
 *
 * It asks for an explanation and documents; it never states or implies a
 * violation, and it carries the same disclaimer as the signal.
 */
import { DISCLAIMER } from "@/lib/labels";

export type InquirySubject = { kind: "project" | "supplier"; name: string; id: string | null };

export type InquiryInput = {
  subject: InquirySubject;
  ruleId: string;
  title: string;
  /** The formula with its actual inputs, as shown on the card. */
  lines: string[];
  sources: { title: string; url: string }[];
  /** The data date (ImportRun.asOfDate) as YYYY-MM-DD, when known. */
  asOf: string | null;
};

/** What the reader asks for, per rule: the documents that would settle the question. */
export const INQUIRY_REQUESTS: Record<string, string[]> = {
  "tender-unverified": ["Энэ төслийн худалдан авах ажиллагааны тендерийн дугаар, урилга", "Тендер зарлаагүй бол түүний үндэслэл"],
  "progress-stale": ["Санхүүжилтийн гүйцэтгэлийн хамгийн сүүлийн тайлан", "Ажлын одоогийн явцын талаарх мэдээлэл"],
  "weak-competition-near-budget": ["Тендерт оролцсон бүх оролцогчийн жагсаалт", "Үнэлгээний хорооны дүгнэлт"],
  "possibly-overdue": ["Ажлыг хүлээлцсэн акт", "Хүлээлцээгүй бол гэрээний хугацааг сунгасан шийдвэр, эсвэл одоогийн төлөв"],
  "short-bidding-window": ["Тендерийн материал хүлээн авах хугацааг тогтоосон үндэслэл", "Тендерийн урилга, нээлтийн тэмдэглэл"],
  "contract-above-tender-budget": ["Гэрээний дүн тендерийн төсөвт өртгөөс зөрсөн үндэслэл", "Гэрээ, түүний нэмэлт өөрчлөлт"],
  "contract-before-tender-opening": ["Гэрээ байгуулсан огноог нотлох баримт", "Тендерийн нээлтийн тэмдэглэл"],
  "winner-not-lowest-bid": ["Үнэлгээний хорооны дүгнэлт", "Шалгарсан оролцогчийг сонгосон шалгуур, үндэслэл"],
  "repeat-winner": ["Эдгээр гэрээний тендерийн үнэлгээний дүгнэлт", "Тендер тус бүрд оролцсон оролцогчдын жагсаалт"],
  "long-bidding-window": ["Тендер хүлээн авах хугацааг энэ хэмжээгээр тогтоосон үндэслэл", "Тендерийн урилга, нээлтийн тэмдэглэл"],
  "funding-before-contract": ["Санхүүжилт олгосон үндэслэл, огноо", "Холбогдох гэрээ, түүний байгуулсан огноо"],
  "year-end-tender": ["Тендерийг энэ хугацаанд зарласан үндэслэл", "Худалдан авах ажиллагааны батлагдсан төлөвлөгөө"],
  "non-open-method": ["Нээлттэй тендерээс өөр арга сонгосон хууль зүйн үндэслэл", "Арга сонголтыг баталсан шийдвэр"],
  "single-bidder": ["Тендерт оролцсон бүх оролцогчийн жагсаалт", "Урилгыг хэрхэн нийтэлсэн тухай мэдээлэл"],
  "most-bidders-eliminated": ["Оролцогч тус бүрийг хассан үндэслэл", "Үнэлгээний хорооны дүгнэлт"],
  "bid-prices-clustered": ["Оролцогч бүрийн үнийн санал", "Үнэлгээний хорооны дүгнэлт"],
  "contract-near-tender-budget": ["Тендерийн төсөвт өртгийг тогтоосон тооцоо", "Гэрээний үнийг тогтоосон үндэслэл"],
  "contract-far-above-supplier-history": ["Гүйцэтгэгчийн туршлагыг үнэлсэн дүгнэлт", "Үнэлгээний хорооны дүгнэлт"],
  "supplier-earlier-contract-unfinished": ["Энэ гүйцэтгэгчийн өмнөх гэрээний хүлээлцсэн акт, эсвэл одоогийн төлөв", "Шинэ гэрээ байгуулахад туршлагыг үнэлсэн дүгнэлт"],
  "contract-without-tender": ["Энэ гэрээний тендерийн урилга, дугаар", "Тендер зарлаагүй бол түүний хууль зүйн үндэслэл"],
  "tender-opening-not-published": ["Тендерийн нээлтийн тэмдэглэл", "Хүлээн авсан саналуудын жагсаалт"],
  "funding-without-contract": ["Санхүүжилт олгосон үндэслэл болсон гэрээ", "Гэрээг нийтэлсэн эсэх, байршил"],
  "budget-without-tender": ["Төсөвт тусгагдсан ажлын худалдан авах ажиллагааны явц", "Тендер зарлаагүй бол түүний үндэслэл, хугацаа"],
  "long-evaluation": ["Үнэлгээний хугацааг сунгасан шийдвэр", "Үнэлгээний хорооны хурлын тэмдэглэл, дүгнэлт"],
  "short-evaluation": ["Үнэлгээний хорооны дүгнэлт, хурлын тэмдэглэл", "Оролцогч тус бүрийн материалыг хэрхэн үнэлсэн тухай"],
  "contract-soon-after-notice": ["Шалгаруулалтын мэдэгдлийг нийтэлсэн огноо, байршил", "Гэрээг энэ хугацаанд байгуулсан үндэслэл"],
  "award-notice-late": ["Шалгаруулалтын мэдэгдлийг нийтэлсэн огноо, байршил", "Хугацаа хэтэрсэн бол түүний тайлбар"],
  "supplier-category-share": ["Эдгээр гэрээний тендерийн үнэлгээний дүгнэлт", "Тендер тус бүрд оролцсон оролцогчдын жагсаалт"],
  "supplier-repeat-in-category": ["Эдгээр тендерийн урилга, оролцогчдын жагсаалт", "Нэг гүйцэтгэгч давтан шалгарсан талаарх тайлбар"],
  "funding-above-contract": ["Гэрээний нийт дүн, нэмэлт өөрчлөлт", "Олгогдсон санхүүжилтийн задаргаа"],
  "supplier-blacklisted": ["Гэрээ байгуулах үед гүйцэтгэгчийн оролцох эрхийг шалгасан баримт", "Хар жагсаалтад байсан компанитай гэрээ байгуулсан үндэслэл"],
  "contract-during-complaint": ["Гомдлыг шийдвэрлэсэн шийдвэр, огноо", "Гомдол хүлээгдэж байхад гэрээ байгуулсан үндэслэл"],
  "tender-complaint": ["Гомдол ба түүнийг шийдвэрлэсэн шийдвэр", "Шийдвэрийн дагуу авсан арга хэмжээ"],
  "late-document-amendment": ["Тендерийн баримт бичигт оруулсан өөрчлөлт, түүнийг нийтэлсэн огноо", "Өөрчлөлтийн дараа хүлээн авах хугацааг сунгаагүй үндэслэл"],
  "deadline-extended-repeatedly": ["Хүлээн авах хугацааг сунгасан шийдвэр бүр, тэдгээрийн үндэслэл", "Сунгалт бүрийг нийтэлсэн мэдэгдэл"],
  "evaluation-unextended-over-limit": ["Үнэлгээний хугацааг сунгасан шийдвэр байгаа эсэх", "Үнэлгээний хорооны хурлын тэмдэглэл, дүгнэлт"],
  "award-notice-not-found": ["Шалгаруулалтын мэдэгдэл, түүнийг нийтэлсэн огноо, байршил", "Нийтлээгүй бол түүний тайлбар"],
  "retender-after-valid-bids": ["Анхны тендерийг цуцалсан шийдвэр, үндэслэл", "Анхны болон дахин зарласан тендерийн үнэлгээний дүгнэлт"],
  "young-supplier": ["Гүйцэтгэгчийн туршлагыг үнэлсэн дүгнэлт", "Тендерийн баримт бичигт тавьсан туршлагын шаардлага"],
  "contract-supplier-changed": ["Гэрээний гүйцэтгэгчийг өөрчилсөн нэмэлт өөрчлөлт, шийдвэр", "Өөрчлөлтийн хууль зүйн үндэслэл"],
  "contract-extended-repeatedly": ["Гэрээний хугацааг сунгасан нэмэлт өөрчлөлт бүр", "Сунгалт бүрийн үндэслэл"],
  "late-opening": ["Тендерийн нээлтийн тэмдэглэл, нээсэн цаг", "Нээлт хойшилсон бол түүний шалтгаан"],
  "award-without-contract": ["Шалгарсан оролцогчтой байгуулсан гэрээ", "Гэрээ байгуулаагүй бол түүний шалтгаан, одоогийн төлөв"],
  "handover-not-found": ["Ажлыг хүлээлцсэн акт", "Хүлээлцээгүй бол гэрээний хугацааг сунгасан шийдвэр, эсвэл одоогийн төлөв"],
  "cancellation-reason-not-found": ["Бүх тендерээс татгалзсан буюу тендерийг цуцалсан шийдвэр, үндэслэл", "Шийдвэрийг нийтэлсэн огноо, байршил"],
};

const DEFAULT_REQUESTS = ["Энэ үзүүлэлтийн талаарх тайлбар", "Холбогдох баримт бичиг"];

export const INQUIRY_ADDRESSEE = "[Хүлээн авагч байгууллагын нэр]";
export const INQUIRY_SENDER = "[Таны овог нэр, холбоо барих утас эсвэл и-мэйл]";

export function buildInquiry(input: InquiryInput): string {
  const { subject } = input;
  const about =
    subject.kind === "project"
      ? `«${subject.name}»${subject.id ? ` (${subject.id})` : ""} төслийн`
      : `«${subject.name}» нийлүүлэгчтэй байгуулсан гэрээнүүдийн`;
  const requests = INQUIRY_REQUESTS[input.ruleId] ?? DEFAULT_REQUESTS;
  const parts = [
    `${INQUIRY_ADDRESSEE}-д`,
    "Мэдээлэл хүсэх тухай",
    `${about} талаар нийтэд нээлттэй баримтаас дараах зүйл ажиглагдлаа.`,
    [`Ажиглалт: ${input.title}`, ...input.lines.map((line) => `- ${line}`)].join("\n"),
    ["Иймд дараах мэдээлэл, баримтыг гаргаж өгнө үү:", ...requests.map((r, i) => `${i + 1}. ${r}`)].join("\n"),
    input.sources.length > 0
      ? ["Ашигласан эх сурвалж:", ...input.sources.map((s) => `- ${s.title}: ${s.url}`)].join("\n")
      : null,
    `${DISCLAIMER} Энэ хүсэлт нь тайлбар, баримт авах зорилготой бөгөөд хэн нэгнийг буруутгаагүй болно.`,
    input.asOf ? `Өгөгдлийн огноо: ${input.asOf}. Эх сурвалж: Tenderly.` : "Эх сурвалж: Tenderly.",
    `Хүндэтгэсэн,\n${INQUIRY_SENDER}`,
  ];
  return parts.filter((p): p is string => p !== null).join("\n\n");
}
