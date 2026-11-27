# Tenderly — Google Sheets → CSV import spec

Энэ баримт нь PM-ийн бөглөх Google Sheet болон developer-ийн CSV importer-ийн хоорондох гэрээ юм.

## Экспортын дүрэм

- `AdminUnits`, `Projects`, `Budgets`, `Tenders`, `Bids`, `Contracts`, `Progress`, `Sources` tab бүрээс тус тус CSV экспортлоно.
- CSV-г Google Sheets-ээс шууд татна (File → Download → Comma-separated values). Мөр устгахгүй, нэмэхгүй.
- Importer 1–4-р мөрийг (гарчиг, заавар) алгасаж, 5-р мөрийг header гэж уншина, 6-р мөрийг (баганын тайлбар) алгасна.
- 7-р мөр нь ЖИШЭЭ мөр. Мөрийн өөрийн түлхүүр багана `ЖИШЭЭ`-ээр эхэлсэн бол importer тэр мөрийг хаана ч байсан алгасна. Түлхүүр багана: `AdminUnits` — `admin_unit_code`; `Sources` — `source_document_id`; `Tenders`, `Bids` — `tender_id`; `Projects`, `Budgets`, `Contracts`, `Progress` — `project_id`. Бодит мөр `ЖИШЭЭ` ID руу заавал алдаа өгнө.
- Бодит өгөгдөл 8-р мөрөөс эхэлнэ. 7-р мөрөнд бодит өгөгдөл байвал importer алдаа өгнө. Огноо `YYYY-MM-DD`; мөнгөн дүн зөвхөн тоо байна (`742212418` ба `742,212,418` хоёул болно: таслал, зай нь зөвхөн мянгатын тусгаарлагч).
- Багана нэмэх, хасахдаа зөвхөн 5-р мөрийн нэрийг бүү өөрчил: баганыг бүхэлд нь (Insert column) нэмж, доорх бүх мөрийг хамт шилжүүлнэ. Өөр хуулбараас мөр paste хийхдээ `data/template/`-ийн баганын дарааллыг баримтална.
- `slug`-ийг PM оруулахгүй. Importer зөвхөн `project_id`-аас үүсгэнэ: `BZD-2026-001` → `bzd-2026-001`. Нэр өөрчлөгдсөн ч URL өөрчлөгдөхгүй.
- `file_path`, `sha256`-г PM оруулахгүй. Хэрэв архивын скрипт хэрэгтэй бол `Sources`-ийн `source_document_id`-аар баяжуулна.

## Sync (CSV татахгүйгээр)

`pnpm run sync` (эсвэл GitHub → Actions → “Sync data from Google Sheet” → Run workflow) нь доорх tab-уудыг Sheet-ээс шууд уншиж, шалгаад, алдаагүй бол сайтыг шинэчилнэ. Гараар CSV татах шаардлагагүй.

- Үр дүн нь Sheet-ийн `Импортын алдаа` tab-д бичигдэнэ: шалгасан цаг, алдаа бүрийн tab, мөр, багана, тухайн нүд рүү очих холбоос, шалтгаан.
- Алдаа нэг л байвал юу ч импортлогдохгүй; сайт өмнөх өгөгдлөөрөө үлдэнэ. Нүдээ засаад sync-ийг дахин ажиллуулна.
- `Импортын алдаа` tab-ыг sync бүр дахин бичдэг тул тэнд гараар юм бичихгүй. Өгөгдлийн tab-уудын нэрийг өөрчлөхгүй.
- Доорх экспортын дүрэм (мөрийн байрлал, ЖИШЭЭ мөр, огнооны хэлбэр) sync-д мөн адил үйлчилнэ.

## Tab → CSV mapping

| Sheet tab | CSV файл | Importer-ийн зорилтот хүснэгт | Тайлбар |
| --- | --- | --- | --- |
| `AdminUnits` | `admin_units.csv` | `AdminUnit` | `admin_unit_code` нь Projects-ийн гадаад түлхүүр. |
| `Projects` | `projects.csv` | `Project` | `tender_search_status`, `contract_search_status`, `progress_search_status` нь data-gap тайлбар, дохионы нотолгоо биш. |
| `Sources` | `source_documents.csv` | `SourceDocument` | Нэг эх сурвалжийн баримтыг нэг л удаа оруулна. |
| `Budgets` | `budget_lines.csv` | `BudgetLine` | `APPROVED` ба `AMENDED`-г нийлүүлж болохгүй. |
| `Tenders` | `tenders.csv` | `Tender` | `tender_id` нь PM-ийн тогтвортой, дахин давтагдахгүй import key. |
| `Bids` | `bids.csv` | `Bid` | `tender_id`-аар Tender-тэй холбогдоно. `supplier_register`, `register_source_document_id` хоосон байж болно. |
| `Contracts` | `contracts.csv` | `Contract` | 20 багана (доор). `tender_id`, `supplier_register`, `register_source_document_id` хоосон байж болно. Анхны гэрээ, сунгалт, хүлээлгэн өгөлт тус бүр өөрийн нотолгоотой. |
| `Progress` | `progress_reports.csv` | `ProgressReport` | `percent` нь 0–100, бутархай байж болно (`13.8`). Санхүүжилтийн гүйцэтгэл, биет явц биш (доор). |

## Contracts tab: 20 багана

5-р мөрийн дараалал (`data/template/contracts.csv`-тэй яг ижил):

1. `project_id`, `tender_id`, `supplier_register`, `register_source_document_id`, `supplier_name`
2. `contract_amount`, `contract_amount_unit`
3. `signed_at`, `start_date`, `end_date`
4. `extended_end_date`, `amendment_source_document_id`, `amendment_source_page` — сунгалт ба түүнийг тогтоосон нэмэлт өөрчлөлт
5. `handed_over_at`, `handover_source_document_id`, `handover_source_page` — хүлээлгэн өгөлт ба түүний акт
6. `source_document_id`, `source_page` — гэрээ өөрөө
7. `verification_status`, `notes`

`extended_end_date` бөглөсөн бол `amendment_source_document_id` заавал; `handed_over_at` бөглөсөн бол `handover_source_document_id` заавал. Огноо, баримт хоёулаа хоосон байвал зүгээр: огноогүй гэрээ (жишээ нь Шилэн дансны тайлангаас зөвхөн дүнг авсан гэрээ) хүчинтэй мөр.

## Progress tab: санхүүжилтийн гүйцэтгэл

Одоогийн бүх Progress мөр нь **санхүүжилтийн гүйцэтгэл**: `percent` = (тухайн жилийн хуримтлагдсан санхүүжилт) / (тухайн жилийн төсөв), дүүргийн сар бүрийн Шилэн дансны тайлангаас. Биет ажлын явц биш.

- UI энэ алхмыг “Санхүүжилтийн гүйцэтгэл” гэж нэрлэнэ; “Явц”, “ажлын гүйцэтгэл” гэж хэзээ ч нэрлэхгүй. “N% дууссан” гэж хэзээ ч харуулахгүй. 100% нь тухайн жилийн мөнгө олгогдсон гэсэн үг, ажил дууссан гэсэн үг биш.
- Хувийг үргэлж `report_date`-тэй хамт харуулна.
- Олгосон дүн ба тухайн жилийн төсөвт тусдаа багана байхгүй. Хуудас тэдгээрийг `note`-оос зөвхөн яг энэ хэлбэрээр уншина: `Санхүүжилтийн гүйцэтгэл (биет явц биш): 2026 оны 10-р сарын эцэст тухайн жилийн төсөв 51,045,100₮-өөс 47,860,521₮ олгогдсон.` Дүнгүүд нь `percent`-тэй (нэг оронтой бутархайн нарийвчлалаар) таарах ёстой. Өөр хэлбэртэй эсвэл таарахгүй бол хуудас дүнгийн оронд “мэдээлэл алга” гэж, `note`-ийг байгаагаар нь харуулна.
- Signal engine `percent`-ийг ажлын явц гэж хэзээ ч уншихгүй. Зөвхөн мөнгө олгогдсон эсэхийг (`percent` > 0) мэднэ. `progress-stale` зөвхөн `report_date`-ийг ашиглана.

## Тогтвортой ID ба холбоос

- `admin_unit_code`: албан нутаг дэвсгэрийн код. PM үүнийг `AdminUnits` tab-аас сонгоно. Албан кодын жагсаалт орох хүртэл хоосон байж болно (хоосон = тодорхойгүй).
- `district_code`: төсөл харьяалагдах дүүргийн код: `BZD`, `SBD`, `CHD`, `BGD`, `HUD`, `SHD`, `ND`, `BND`, `BHD`. Хоосон, эсвэл багана нь байхгүй бол importer `project_id`-ийн эхний хэсгээс уншина (`BZD-2026-001` → `BZD`). Аль нь ч дүүргийн код биш бол алдаа өгнө.
- `project_id`: PM өгөх, давхардахгүй ID. Жишээ: `BZD-2026-001`.
- `tender_id`: PM өгөх, давхардахгүй ID. Албан `tender_code` давхцах, багцтай байх, дахин зарлагдах боломжтой тул join key болгож ашиглахгүй.
- `source_document_id`: PM өгөх, давхардахгүй ID. Бусад fact row бүр эх сурвалжийн ID-тай байх ёстой.
- `Bids.tender_id` болон `Contracts.tender_id` нь `Tenders.tender_id`-тай холбогдоно.

## Validation ба утгууд

- Бүх dropdown нь stop validation-той. Жагсаалтад байхгүй утгыг importer мөн reject хийнэ.
- `verification_status` зөвхөн `Budgets`, `Tenders`, `Contracts`, `Progress`-д байна: `VERIFIED`, `UNVERIFIED`, `REJECTED`.
- `REJECTED` мөрийг (tender, budget, contract, progress) app болон signal engine бүх нийлбэр, timeline, signal тооцооноос хасна. Тэдгээрийг зөвхөн дотоод шалгалтын зорилгоор хадгалах бөгөөд баталгаатай баримт мэт хэзээ ч үзүүлэхгүй.
- `UNVERIFIED` мөрийг хадгалж, UI дээр “Баталгаажаагүй” гэж тод харуулна. Хоосон `verification_status` (`Budgets`, `Contracts`, `Progress`) нь `UNVERIFIED` гэж тооцогдоно. Signal-д `UNVERIFIED` мөр тооцогдоно, гэхдээ тэмдэглэгдэнэ (доор).
- `Projects` болон `Sources` verification status-гүй. Тэдгээрийн эх сурвалжийн холбоос, тайлбар нь Sources/notes-д байна.
- `Projects` search status утгууд: `NOT_SEARCHED`, `SEARCHED_NOT_FOUND`, `FOUND`.
- Sheet-ийн дүнгийн баганууд: `amount`, `budget_amount`, `price`, `contract_amount`. Тэдгээрийн нэгж `amount_unit`, `budget_amount_unit`, `price_unit`, `contract_amount_unit`: `MNT`, `THOUSAND_MNT`, `MILLION_MNT`. Importer бүх дүнг MNT BigInt болгон normalise хийж, original text-г хадгална. `*_mnt` / `*Mnt` нь зөвхөн normalise хийсний дараах Prisma талбар.
- `invitation_id` болон `supplier_register` текст хэлбэртэй. Эхний `0` болон урт цифрийг Excel/Sheets тоо болгон хөрвүүлэхгүй.
- `supplier_register` нь компанийн 7 оронтой дугаар, эсвэл эх сурвалж өгөөгүй бол хоосон. Хувь хүний регистрийн дугаар хэзээ ч болохгүй. Хоосон үед нэг тендерт нэг компани хоёр санал өгсөн эсэхийг `supplier_name`-ээр (том жижиг үсэг, илүү зайг үл тооцон) шалгана.
- `register_source_document_id` (`Bids`, `Contracts`): `supplier_register`-ийг тухайн мөрийн баримт өөрөө өгсөн бол **хоосон** үлдээнэ. Баримтад регистр байхгүй, улсын бүртгэлийн нээлттэй өгөгдлөөс (opendata.burtgel.gov.mn) компанийн нэрээр хайж олсон бол тэр бүртгэлийн мэдээллийг `Sources`-д нэг мөр болгон нэмж, ID-г нь энд бичнэ. Зөвхөн яг ижил нэртэй **ганц** хуулийн этгээд гарсан үед л бөглөнө; хэд хэдэн компани гарвал таамаглахгүй, `supplier_register`-ийг хоосон үлдээнэ. Сайт ийм дугаарыг «нэрээр тулгасан» гэж тэмдэглэж, бүртгэлийн мэдээллийн холбоосыг харуулна. `supplier_register` хоосон байхад энэ баганыг бөглөх, эсвэл мөрийн өөрийн `source_document_id`-г давтаж бичихийг importer reject хийнэ.

## Importer шаардлага

- CSV-үүдийг бүхэлд нь zod-оор шалгаж дууссаны дараа л transaction эхэлнэ.
- Буруу мөр дээр файл, Sheet-ийн мөрийн дугаар (шууд татсан CSV-ийн мөрийн дугаартай ижил), багана, шалтгааныг харуулж import-ыг бүтнээр нь зогсооно.
- `source_document_id` заасан мөр бүр Sources-д байх ёстой. `tender_id` заасан Bid/Contract бүр Tenders-д байх ёстой.
- `SEARCHED_NOT_FOUND` нь “олдоогүй” гэсэн бүтэцтэй data-quality тэмдэглэл. Үүнийг зөрчил, авлигын нотолгоо гэж хэзээ ч харуулахгүй.

## Signal ба баталгаажаагүй өгөгдөл

- `REJECTED` мөрийг (tender, budget, contract, progress) signal тооцооноос бүрэн хасна. Хасагдсан tender-ийн саналууд (Bids) хамт хасагдана.
- `VERIFIED` ба `UNVERIFIED` мөр хоёулаа тооцогдоно.
- `FIRED` эсвэл `NOT_FIRED` үр дүн `UNVERIFIED` мөрөөс хамаарч байвал (тэр мөрүүдийг хасахад үр дүн өөрчлөгдөх бол) signal `basedOnUnverified: true` тэмдэгтэй, тэр мөрүүдийн `source_document_id`-ийн жагсаалттай хадгалагдана. UI тухайн signal-ийн хажууд “баталгаажаагүй өгөгдөл дээр суурилсан” гэсэн тэмдгийг эх сурвалжийн холбоостой харуулна. `NOT_COMPUTABLE` үр дүнд энэ тэмдэг тавигдахгүй.
- Бүрэн байдлын дүрэм сулрахгүй: `weak-competition-near-budget` нь `bid_list_status = COMPLETE` ба яг нэг `VALID` санал шаардана, эс бөгөөс `NOT_COMPUTABLE`. Одоогоор бүх шинэ tender `UNKNOWN` тул тэдгээрт `NOT_COMPUTABLE` гарах нь хэвийн.
- Хоосон утгыг (огноо, регистр, хороо) importer болон signal хэзээ ч нөхөж бөглөхгүй, таамаглахгүй. Шаардлагатай утга дутуу бол signal `NOT_COMPUTABLE` болно.
- Гэрээний (сунгасан бол `extended_end_date`, үгүй бол `end_date`) хугацаа өнгөрсөн ба `handed_over_at` хоосон бол signal нь **мэдээлэл дутуу** (DATA_GAP) ангилалд “Гэрээний хугацаа дууссан, хүлээлцсэн баримт олдоогүй” гэж гарна. Ажил хоцорсон, дуусаагүй гэж хэзээ ч хэлэхгүй. `end_date` хоосон бол `NOT_COMPUTABLE`. Дууссан огнооноос хойших онд санхүүжилт олгогдсон (`percent` > 0) Progress мөр байвал “гэрээний хугацаа дууссанаас хойш санхүүжилт олгогдсон” гэж дэлгэрэнгүйд нэмнэ; ангиллыг өөрчлөхгүй. Хүлээлгэн өгсөн актыг олбол `handed_over_at` ба `handover_source_document_id`-г бөглөхөд signal арилна.

## Иргэдээс ирсэн баримт («Дутуу баримт» хуудас)

Сайтын `/dutuu` хуудас төсөл бүрд дутуу байгаа зүйлийг жагсаана. `SUBMIT_FORM_URL` тохируулсан үед дутуу зүйл бүрийн хажууд «Баримт илгээх» холбоос гарч, багийн Google Form-ыг төслийн ID болон дутуу зүйлийн нэрээр урьдчилан бөглөж нээнэ. Хариулт нь өгөгдлийн Sheet-ээс тусдаа, Form-той холбосон өөр Spreadsheet-д («Tenderly: дутуу баримт илгээх (Responses)») орно. Sync болон importer түүнийг уншихгүй.

- Form-д дөрвөн асуулт хангалттай: төслийн ID, дутуу зүйл, баримтын холбоос (заавал), хаанаас олсон тухай тайлбар. Нэр, имэйл хаяг **асуухгүй, цуглуулахгүй**.
- Ирсэн мөрийг шууд хуулж болохгүй. Эхлээд холбоосыг нээж, баримт нь албан ёсны эх сурвалжид байгаа эсэх, тухайн төсөлд хамаарах эсэхийг шалгана.
- Тохирсон бол баримтыг `Sources`-д шинэ `source_document_id`-тай нэмж, дараа нь харгалзах tab-д (Tenders, Bids, Contracts, Progress) мөрийг тэр ID-тай оруулна. Шалгаж дуусаагүй бол `verification_status = UNVERIFIED`.
- Гэрээ эсвэл тендер олдсон бол `Projects`-ын харгалзах search status-ыг `FOUND` болгоно. Саналын жагсаалт бүрэн болсон бол `bid_list_status = COMPLETE`, хүлээлцсэн акт бол `handed_over_at` ба `handover_source_document_id`-г бөглөнө.
- Тохироогүй, эсвэл шалгах боломжгүй хариултыг хаана ч оруулахгүй. Хариултын Spreadsheet-д шалгасан эсэхээ тэмдэглэх багана нэмж болно.
- Иргэний илгээсэн зүйл баг шалгаж, эх сурвалжтай нь бүртгэхээс өмнө сайтад хэзээ ч гарахгүй.
