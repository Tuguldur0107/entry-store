// POST /api/platform/payouts/<id> { action: mark_paid | release | cancel, bankRef?, note? } — Entry Console.
// mark_paid-д банкны лавлах ЗААВАЛ; release / cancel-д шалтгаан ЗААВАЛ.
import { NextResponse } from "next/server";
import { platformAuthorized } from "@/lib/platform-auth";
import { isPayoutAction, parseBankRef } from "@/lib/payouts/plan";
import { transitionPayout } from "@/lib/payouts/store";

export const dynamic = "force-dynamic";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!platformAuthorized(request)) return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  const { id } = await params;
  const body = (await request.json().catch(() => null)) as { action?: unknown; bankRef?: unknown; note?: unknown } | null;
  if (!UUID.test(id) || !body || !isPayoutAction(body.action)) return NextResponse.json({ ok: false, error: "bad_request" }, { status: 400 });
  const bankRef = parseBankRef(body.bankRef);
  const note = typeof body.note === "string" && body.note.trim() ? body.note.trim().slice(0, 500) : null;
  if (body.action === "mark_paid" && !bankRef) return NextResponse.json({ ok: false, error: "bank_ref_required" }, { status: 400 });
  if (body.action !== "mark_paid" && !note) return NextResponse.json({ ok: false, error: "note_required" }, { status: 400 });
  const result = await transitionPayout(id, body.action, { bankRef, note });
  if (!result.ok) return NextResponse.json({ ok: false, error: result.code }, { status: result.code === "not_found" ? 404 : 409 });
  return NextResponse.json({ ok: true });
}
