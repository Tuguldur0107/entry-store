// POST /api/platform/refunds/<id> { action: approve | reject | mark_refunded, note?, bankRef? } — Entry Console.
// reject-д шалтгаан ЗААВАЛ (худалдан авагчид харагдана); mark_refunded-д банкны лавлах ЗААВАЛ.
import { NextResponse } from "next/server";
import { platformAuthorized } from "@/lib/platform-auth";
import { parseBankRef } from "@/lib/payouts/plan";
import { isRefundAction } from "@/lib/refunds/policy";
import { transitionRefund } from "@/lib/refunds/store";

export const dynamic = "force-dynamic";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!platformAuthorized(request)) return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  const { id } = await params;
  const body = (await request.json().catch(() => null)) as { action?: unknown; note?: unknown; bankRef?: unknown } | null;
  if (!UUID.test(id) || !body || !isRefundAction(body.action)) return NextResponse.json({ ok: false, error: "bad_request" }, { status: 400 });
  const note = typeof body.note === "string" && body.note.trim() ? body.note.trim().slice(0, 500) : null;
  const bankRef = parseBankRef(body.bankRef);
  if (body.action === "reject" && !note) return NextResponse.json({ ok: false, error: "note_required" }, { status: 400 });
  if (body.action === "mark_refunded" && !bankRef) return NextResponse.json({ ok: false, error: "bank_ref_required" }, { status: 400 });
  const result = await transitionRefund(id, body.action, { note, bankRef });
  if (!result.ok) return NextResponse.json({ ok: false, error: result.code }, { status: result.code === "not_found" ? 404 : 409 });
  return NextResponse.json({ ok: true });
}
