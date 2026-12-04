// POST /api/platform/sellers/<id> { action: approve | reject | suspend | reinstate, actor, note? } — reject/suspend-д note ЗААВАЛ — Entry Console.
import { NextResponse } from "next/server";
import { platformAuthorized } from "@/lib/platform-auth";
import { transitionSeller } from "@/lib/seller/store";
import { isSellerAction } from "@/lib/seller/validate";

export const dynamic = "force-dynamic";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!platformAuthorized(request)) return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  const { id } = await params;
  const body = (await request.json().catch(() => null)) as { action?: unknown; actor?: unknown; note?: unknown } | null;
  if (!UUID.test(id) || !body || !isSellerAction(body.action))
    return NextResponse.json({ ok: false, error: "bad_request" }, { status: 400 });
  const actor = typeof body.actor === "string" && body.actor.trim() ? body.actor.trim().slice(0, 100) : "console";
  const note = typeof body.note === "string" && body.note.trim() ? body.note.trim().slice(0, 500) : null;
  if ((body.action === "suspend" || body.action === "reject") && !note) return NextResponse.json({ ok: false, error: "note_required" }, { status: 400 });

  const result = await transitionSeller(id, body.action, actor, note);
  if (!result.ok) return NextResponse.json({ ok: false, error: result.code }, { status: result.code === "not_found" ? 404 : 409 });
  return NextResponse.json({ ok: true, seller: result.seller });
}
