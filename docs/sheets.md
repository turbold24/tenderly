# Төсвийн мөр — Google Sheets → CSV import spec

Энэ баримт нь PM-ийн бөглөх Google Sheet болон developer-ийн CSV importer-ийн хоорондох гэрээ юм.

## Экспортын дүрэм

- `AdminUnits`, `Projects`, `Budgets`, `Tenders`, `Bids`, `Contracts`, `Progress`, `Sources` tab бүрээс тус тус CSV экспортлоно.
- CSV-г Google Sheets-ээс шууд татна (File → Download → Comma-separated values). Мөр устгахгүй, нэмэхгүй.
- Importer 1–4-р мөрийг (гарчиг, заавар) алгасаж, 5-р мөрийг header гэж уншина, 6-р мөрийг (баганын тайлбар) алгасна.
- 7-р мөр нь ЖИШЭЭ мөр. Мөрийн өөрийн түлхүүр багана `ЖИШЭЭ`-ээр эхэлсэн бол importer тэр мөрийг хаана ч байсан алгасна. Түлхүүр багана: `AdminUnits` — `admin_unit_code`; `Sources` — `source_document_id`; `Tenders`, `Bids` — `tender_id`; `Projects`, `Budgets`, `Contracts`, `Progress` — `project_id`. Бодит мөр `ЖИШЭЭ` ID руу заавал алдаа өгнө.
- Бодит өгөгдөл 8-р мөрөөс эхэлнэ. 7-р мөрөнд бодит өгөгдөл байвал importer алдаа өгнө. Огноо `YYYY-MM-DD`; мөнгөн дүн зөвхөн тоо байна.
- `slug`-ийг PM оруулахгүй. Importer зөвхөн `project_id`-аас үүсгэнэ: `BZD-2026-001` → `bzd-2026-001`. Нэр өөрчлөгдсөн ч URL өөрчлөгдөхгүй.
- `file_path`, `sha256`-г PM оруулахгүй. Хэрэв архивын скрипт хэрэгтэй бол `Sources`-ийн `source_document_id`-аар баяжуулна.

## Tab → CSV mapping

| Sheet tab | CSV файл | Importer-ийн зорилтот хүснэгт | Тайлбар |
| --- | --- | --- | --- |
| `AdminUnits` | `admin_units.csv` | `AdminUnit` | `admin_unit_code` нь Projects-ийн гадаад түлхүүр. |
| `Projects` | `projects.csv` | `Project` | `tender_search_status`, `contract_search_status`, `progress_search_status` нь data-gap тайлбар, дохионы нотолгоо биш. |
| `Sources` | `source_documents.csv` | `SourceDocument` | Нэг эх сурвалжийн баримтыг нэг л удаа оруулна. |
| `Budgets` | `budget_lines.csv` | `BudgetLine` | `APPROVED` ба `AMENDED`-г нийлүүлж болохгүй. |
| `Tenders` | `tenders.csv` | `Tender` | `tender_id` нь PM-ийн тогтвортой, дахин давтагдахгүй import key. |
| `Bids` | `bids.csv` | `Bid` | `tender_id`-аар Tender-тэй холбогдоно. |
| `Contracts` | `contracts.csv` | `Contract` | `tender_id` хоосон байж болно. Анхны гэрээ (`source_document_id`, `source_page`), сунгалт (`amendment_source_document_id`, `amendment_source_page`), хүлээлгэн өгөлт (`handover_source_document_id`, `handover_source_page`) тус бүр өөрийн нотолгоотой. |
| `Progress` | `progress_reports.csv` | `ProgressReport` | `percent` нь 0–100 байна. |

## Тогтвортой ID ба холбоос

- `admin_unit_code`: албан нутаг дэвсгэрийн код. PM үүнийг `AdminUnits` tab-аас сонгоно.
- `project_id`: PM өгөх, давхардахгүй ID. Жишээ: `BZD-2026-001`.
- `tender_id`: PM өгөх, давхардахгүй ID. Албан `tender_code` давхцах, багцтай байх, дахин зарлагдах боломжтой тул join key болгож ашиглахгүй.
- `source_document_id`: PM өгөх, давхардахгүй ID. Бусад fact row бүр эх сурвалжийн ID-тай байх ёстой.
- `Bids.tender_id` болон `Contracts.tender_id` нь `Tenders.tender_id`-тай холбогдоно.

## Validation ба утгууд

- Бүх dropdown нь stop validation-той. Жагсаалтад байхгүй утгыг importer мөн reject хийнэ.
- `verification_status` зөвхөн `Budgets`, `Tenders`, `Contracts`, `Progress`-д байна: `VERIFIED`, `UNVERIFIED`, `REJECTED`.
- `REJECTED` мөрийг (tender, budget, contract, progress) app болон signal engine бүх нийлбэр, timeline, signal тооцооноос хасна. Тэдгээрийг зөвхөн дотоод шалгалтын зорилгоор хадгалах бөгөөд баталгаатай баримт мэт хэзээ ч үзүүлэхгүй.
- `UNVERIFIED` мөрийг хадгалж, UI дээр “Баталгаажаагүй” гэж тод харуулна. Хоосон `verification_status` (`Budgets`, `Contracts`, `Progress`) нь `UNVERIFIED` гэж тооцогдоно.
- `Projects` болон `Sources` verification status-гүй. Тэдгээрийн эх сурвалжийн холбоос, тайлбар нь Sources/notes-д байна.
- `Projects` search status утгууд: `NOT_SEARCHED`, `SEARCHED_NOT_FOUND`, `FOUND`.
- Sheet-ийн дүнгийн баганууд: `amount`, `budget_amount`, `price`, `contract_amount`. Тэдгээрийн нэгж `amount_unit`, `budget_amount_unit`, `price_unit`, `contract_amount_unit`: `MNT`, `THOUSAND_MNT`, `MILLION_MNT`. Importer бүх дүнг MNT BigInt болгон normalise хийж, original text-г хадгална. `*_mnt` / `*Mnt` нь зөвхөн normalise хийсний дараах Prisma талбар.
- `invitation_id` болон `supplier_register` текст хэлбэртэй. Эхний `0` болон урт цифрийг Excel/Sheets тоо болгон хөрвүүлэхгүй.

## Importer шаардлага

- CSV-үүдийг бүхэлд нь zod-оор шалгаж дууссаны дараа л transaction эхэлнэ.
- Буруу мөр дээр файл, Sheet-ийн мөрийн дугаар (шууд татсан CSV-ийн мөрийн дугаартай ижил), багана, шалтгааныг харуулж import-ыг бүтнээр нь зогсооно.
- `source_document_id` заасан мөр бүр Sources-д байх ёстой. `tender_id` заасан Bid/Contract бүр Tenders-д байх ёстой.
- `SEARCHED_NOT_FOUND` нь “олдоогүй” гэсэн бүтэцтэй data-quality тэмдэглэл. Үүнийг зөрчил, авлигын нотолгоо гэж хэзээ ч харуулахгүй.
