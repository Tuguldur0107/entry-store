// POST /api/orders/<id>/check — худалдан авагчийн [Шалгах] / хуудасны автомат асуулга. Зөвхөн өөрийн захиалга.
import { NextResponse } from "next/server";
import { currentSession } from "@/lib/auth/current";
import { checkOrder, findOrder } from "@/lib/orders/store";
import { qpayConfig } from "@/lib/qpay/client";

export const dynamic = "force-dynamic";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await currentSession();
  if (!session || !UUID.test(id)) return NextResponse.json({ ok: false }, { status: 401 });
  const order = await findOrder(id);
  if (!order || order.buyerEntryUserId !== session.sub) return NextResponse.json({ ok: false }, { status: 404 });
  const config = qpayConfig();
  const status = config ? await checkOrder(order, config) : order.status;
  return NextResponse.json({ ok: true, status });
}
