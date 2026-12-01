// POST /api/seller/products (multipart) — батлагдсан seller бүтээгдэхүүн + файлаа оруулна. Шалгалт серверт.
import { NextResponse } from "next/server";
import { createSellerProduct } from "@/lib/products/store";
import { MAX_FILE_BYTES, validateProduct } from "@/lib/products/validate";
import { currentApprovedSeller } from "@/lib/seller/current";
import { baseUrl } from "@/lib/site";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  if (request.headers.get("origin") !== baseUrl(request)) return NextResponse.json({ ok: false, failed: "origin" }, { status: 403 });
  const me = await currentApprovedSeller();
  if (!me) return NextResponse.json({ ok: false, failed: "seller" }, { status: 403 });
  // Хэт том биеийг уншихаас ӨМНӨ татгалзана (файл + талбарууд).
  const length = Number(request.headers.get("content-length") ?? "0");
  if (length > MAX_FILE_BYTES + 512 * 1024) return NextResponse.json({ ok: false, errors: { file: "tooLarge" } }, { status: 413 });

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return NextResponse.json({ ok: false, failed: "form" }, { status: 400 });
  }
  const upload = form.get("file");
  const file = upload instanceof File ? upload : null;
  const fields = Object.fromEntries([...form.entries()].filter(([, v]) => typeof v === "string"));
  const result = validateProduct(fields, file ? { name: file.name, size: file.size } : null);
  if (!result.ok || !file) return NextResponse.json({ ok: false, errors: result.ok ? { file: "required" } : result.errors }, { status: 422 });

  try {
    const product = await createSellerProduct(me.seller.id, result.value, { name: file.name, data: Buffer.from(await file.arrayBuffer()) });
    console.log(`[product] created id=${product.id} seller=${me.seller.id}`);
    return NextResponse.json({ ok: true, slug: product.slug });
  } catch (error) {
    console.error("[product] хадгалж чадсангүй:", error instanceof Error ? error.message : error);
    return NextResponse.json({ ok: false, failed: "server" }, { status: 500 });
  }
}
