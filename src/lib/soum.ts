/**
 * The soums an aimag project's name mentions. The sheet has no soum column,
 * so, as with a district project's khoroo (lib/khoroo.ts), the only place a
 * soum appears is the name as the budget writes it: "Архангай аймаг, Тариат
 * сум, …", "Хархорин сумын сургуулийн …". Used to browse an aimag's list
 * only; nothing is computed from it.
 */
const SOUM = /([А-ЯӨҮЁ][а-яөүё]+(?:-[А-ЯӨҮЁ]?[а-яөүё]+)*)\s+сум(?:ын|анд|д)?(?![а-яөүё])/gu;

/** Soum names in the order written, without duplicates: "… Тариат сум, Хархорин сумын …" → ["Тариат", "Хархорин"]. */
export function soumsFromName(name: string): string[] {
  return [...new Set([...name.matchAll(SOUM)].map((m) => m[1]!))];
}

/** "Тариат сум". */
export const soumLabel = (soum: string) => `${soum} сум`;
