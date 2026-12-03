// POST /api/seller/products/<id>/edit (multipart) — өөрийн бүтээгдэхүүнийг засах; файл сонгосон бол солино.
import { NextResponse } from "next/server";
import { updateSellerProduct } from "@/lib/products/store";
import { MAX_FILE_BYTES, validateProduct } from "@/lib/products/validate";
import { currentApprovedSeller } from "@/lib/seller/current";
import { baseUrl } from "@/lib/site";

export const dynamic = "force-dynamic";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (request.headers.get("origin") !== baseUrl(request)) return NextResponse.json({ ok: false, failed: "origin" }, { status: 403 });
  const me = await currentApprovedSeller();
  if (!me) return NextResponse.json({ ok: false, failed: "seller" }, { status: 403 });
  const { id } = await params;
  if (!UUID.test(id)) return NextResponse.json({ ok: false, failed: "server" }, { status: 404 });
  const length = Number(request.headers.get("content-length") ?? "0");
  if (length > MAX_FILE_BYTES + 512 * 1024) return NextResponse.json({ ok: false, errors: { file: "tooLarge" } }, { status: 413 });

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return NextResponse.json({ ok: false, failed: "form" }, { status: 400 });
  }
  const upload = form.get("file");
  const file = upload instanceof File && upload.size > 0 ? upload : null;
  const fields = Object.fromEntries([...form.entries()].filter(([, v]) => typeof v === "string"));
  const result = validateProduct(fields, file ? { name: file.name, size: file.size } : null, { fileRequired: false });
  if (!result.ok) return NextResponse.json({ ok: false, errors: result.errors }, { status: 422 });

  try {
    const ok = await updateSellerProduct(me.seller.id, id, result.value, file ? { name: file.name, data: Buffer.from(await file.arrayBuffer()) } : null);
    if (!ok) return NextResponse.json({ ok: false, failed: "server" }, { status: 404 });
    console.log(`[product] updated id=${id} seller=${me.seller.id} file=${file ? "replaced" : "kept"}`);
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("[product] засвар хадгалагдсангүй:", error instanceof Error ? error.message : error);
    return NextResponse.json({ ok: false, failed: "server" }, { status: 500 });
  }
}
