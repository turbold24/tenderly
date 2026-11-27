/**
 * The bidding network of one district, or of the whole city, read from the
 * database and the organizer's participation file. Server only. The pure
 * building is in bid-network.ts.
 */
import participation from "../../../data/organizer/participation.json";
import { type BidNetwork, buildBidNetwork } from "./bid-network";
import { type OrganizerInvitation, invitationOf } from "./organizer";
import { getNetworkRows, getSupplierRows } from "./queries";
import { buildSuppliers } from "./suppliers";

const INVITATIONS = participation.invitations as OrganizerInvitation[];

export async function getBidNetwork(districtCode?: string): Promise<BidNetwork> {
  const [all, scoped, rows] = await Promise.all([getSupplierRows(), getSupplierRows(districtCode), getNetworkRows()]);
  // Signals are city-wide, as on the lists: a supplier carries the same one in every scope.
  const signalOf = new Map(buildSuppliers(all).map((s) => [s.identity.key, s.signal]));
  const suppliers = buildSuppliers(scoped).map((s) => ({ ...s, signal: signalOf.get(s.identity.key) ?? s.signal }));
  return buildBidNetwork(suppliers, {
    tenders: rows.tenders.map((t) => ({ id: t.id, invitation: invitationOf(t.notes), project: t.project, complaintCount: t._count.complaints })),
    invitations: districtCode ? INVITATIONS.filter((i) => i.district === districtCode) : INVITATIONS,
    blacklist: rows.blacklist.map((b) => b.supplierRegister),
  });
}
