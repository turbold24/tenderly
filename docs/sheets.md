# Төсвийн мөр — Google Sheets → CSV import spec

Энэ баримт нь PM-ийн бөглөх Google Sheet болон developer-ийн CSV importer-ийн хоорондох гэрээ юм.

## Экспортын дүрэм

- `AdminUnits`, `Projects`, `Budgets`, `Tenders`, `Bids`, `Contracts`, `Progress`, `Sources` tab бүрээс тус тус CSV экспортлоно.
- 1–4-р мөр нь гарчиг, заавар тул экспортод орохгүй.
- 5-р мөр нь CSV-ийн header байна.
- 6-р мөр нь баганын тайлбар тул экспортод орохгүй.
- 7-р мөр болон `project_id`, `tender_id`, `source_document_id`, `admin_unit_code` нь `ЖИШЭЭ`-ээр эхэлсэн бүх мөрийг importer алгасна.
- Бодит өгөгдөл 8-р мөрөөс эхэлнэ. Огноо `YYYY-MM-DD`; мөнгөн дүн зөвхөн тоо байна.
- `slug`-ийг PM оруулахгүй. Importer `project_id` ба `project_name`-аас тогтвортой slug үүсгэнэ.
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
| `Contracts` | `contracts.csv` | `Contract` | `tender_id` хоосон байж болно. |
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
- `REJECTED` tender-ийг app болон signal engine бүх тооцоонд үл тооцно.
- `Projects` болон `Sources` verification status-гүй. Тэдгээрийн эх сурвалжийн холбоос, тайлбар нь Sources/notes-д байна.
- `Projects` search status утгууд: `NOT_SEARCHED`, `SEARCHED_NOT_FOUND`, `FOUND`.
- `amount_unit`, `budget_amount_unit`, `price_unit`, `contract_amount_unit`: `MNT`, `THOUSAND_MNT`, `MILLION_MNT`. Importer бүх дүнг MNT BigInt болгон normalise хийж, original text-г хадгална.
- `invitation_id` болон `supplier_register` текст хэлбэртэй. Эхний `0` болон урт цифрийг Excel/Sheets тоо болгон хөрвүүлэхгүй.

## Importer шаардлага

- CSV-үүдийг бүхэлд нь zod-оор шалгаж дууссаны дараа л transaction эхэлнэ.
- Буруу мөр дээр файл, CSV мөрийн дугаар, багана, шалтгааныг харуулж import-ыг бүтнээр нь зогсооно.
- `source_document_id` заасан мөр бүр Sources-д байх ёстой. `tender_id` заасан Bid/Contract бүр Tenders-д байх ёстой.
- `SEARCHED_NOT_FOUND` нь “олдоогүй” гэсэн бүтэцтэй data-quality тэмдэглэл. Үүнийг зөрчил, авлигын нотолгоо гэж хэзээ ч харуулахгүй.
