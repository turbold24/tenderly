/**
 * The bids of a tender: supplier, evaluation result and price. A real table;
 * below 640px each row restacks (td-bids CSS in globals.css), so nothing
 * scrolls sideways. The restacked rows keep table roles so they are still
 * announced as one table.
 */
import type { EvaluationStatus } from "@/generated/prisma/enums";
import { EVALUATION_STATUS, REGISTER_BY_NAME_SHORT } from "@/lib/labels";
import { supplierIdentity } from "@/lib/suppliers";
import { Amount } from "./amount";
import { Tag } from "./badge";
import { Link } from "./link";

export type BidRow = {
  id: number;
  supplierName: string;
  supplierRegister: string | null;
  /** Set when the register was taken from another document, matched by the name. */
  registerSourceDocumentId: string | null;
  priceMnt: bigint | null;
  evaluationStatus: EvaluationStatus;
  isWinner: boolean;
  comment: string | null;
};

export function bidCaption(bids: BidRow[]) {
  const eliminated = bids.filter((b) => b.evaluationStatus === "ELIMINATED").length;
  return eliminated > 0 ? `${bids.length} үнийн санал, ${eliminated} нь хасагдсан` : `${bids.length} үнийн санал`;
}

function Result({ bid }: { bid: BidRow }) {
  if (bid.isWinner) return <Tag kind="winner" />;
  if (bid.evaluationStatus === "ELIMINATED") return <Tag kind="eliminated" />;
  // Not a tag: "Шаардлага хангасан" or "Тодорхойгүй" as plain text.
  return <span className="text-small text-fg-muted">{EVALUATION_STATUS[bid.evaluationStatus]}</span>;
}

export function BidTable({ bids }: { bids: BidRow[] }) {
  return (
    <table className="td-bids" role="table">
      <caption>{bidCaption(bids)}</caption>
      <thead role="rowgroup">
        <tr role="row">
          <th scope="col" role="columnheader">
            Нийлүүлэгч
          </th>
          <th scope="col" role="columnheader">
            Үнэлгээ
          </th>
          <th scope="col" role="columnheader" className="td-bids__price">
            Үнийн санал
          </th>
        </tr>
      </thead>
      <tbody role="rowgroup">
        {bids.map((b) => (
          <tr key={b.id} role="row">
            <td role="cell" className="td-bids__supplier">
              <Link href={`/niiluulegch/${supplierIdentity(b).slug}`} className="break-words">
                {b.supplierName}
              </Link>
              {b.supplierRegister ? (
                <span className="block text-meta text-fg-muted">
                  РД {b.supplierRegister}
                  {b.registerSourceDocumentId ? ` (${REGISTER_BY_NAME_SHORT})` : null}
                </span>
              ) : null}
              {b.comment ? <span className="block text-meta text-fg-muted">{b.comment}</span> : null}
            </td>
            <td role="cell" className="td-bids__status">
              <Result bid={b} />
            </td>
            <td role="cell" className="td-bids__price" data-label="Үнийн санал">
              <Amount value={b.priceMnt} />
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
