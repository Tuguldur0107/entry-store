// POST /api/seller/payout-account (form: bank, account, next) — батлагдсан seller шилжүүлэх дансаа бүртгэнэ.
import { NextResponse } from "next/server";
import { safeNextPath } from "@/lib/auth/session";
import { currentApprovedSeller } from "@/lib/seller/current";
import { setPayoutAccount } from "@/lib/seller/store";
import { validatePayoutAccount } from "@/lib/seller/validate";
import { baseUrl } from "@/lib/site";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  if (request.headers.get("origin") !== baseUrl(request)) return NextResponse.json({ ok: false }, { status: 403 });
  const me = await currentApprovedSeller();
  const form = await request.formData().catch(() => null);
  const next = safeNextPath(String(form?.get("next") ?? ""), "/");
  if (!me || !form) return NextResponse.json({ ok: false }, { status: 403 });
  const account = validatePayoutAccount({ bank: form.get("bank"), account: form.get("account") });
  const target = new URL(next, baseUrl(request));
  if (!account) target.searchParams.set("account", "invalid");
  else {
    await setPayoutAccount(me.seller.id, account);
    target.searchParams.set("account", "saved");
  }
  return NextResponse.redirect(target, 303);
}
