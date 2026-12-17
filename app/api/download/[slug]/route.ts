// GET /api/download/<slug> — файлыг ЗӨВХӨН худалдан авсан хүн (эрх хүчинтэй) эсвэл seller өөрөө татна.
// Бүтээгдэхүүн нуугдсан / seller түр зогссон ч худалдан авсан эрх ХЭВЭЭР (D4).
import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { currentSession } from "@/lib/auth/current";
import { getDb } from "@/lib/db";
import { products, sellers } from "@/lib/db/schema";
import { hasEntitlement, loadProductFile } from "@/lib/products/store";
import { markFirstDownload } from "@/lib/refunds/store";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const session = await currentSession();
  if (!session || !process.env.DATABASE_URL) return NextResponse.json({ ok: false }, { status: 401 });
  const [row] = await getDb()
    .select({ id: products.id, sellerUser: sellers.entryUserId })
    .from(products)
    .innerJoin(sellers, eq(sellers.id, products.sellerId))
    .where(eq(products.slug, slug))
    .limit(1);
  // Эрхгүй ба байхгүй хоёрыг ялгахгүй (бүтээгдэхүүн байгаа эсэхийг задлахгүй).
  if (!row || !(row.sellerUser === session.sub || (await hasEntitlement(session.sub, row.id)))) return NextResponse.json({ ok: false }, { status: 404 });
  const file = await loadProductFile(row.id);
  if (!file) return NextResponse.json({ ok: false }, { status: 404 });
  // Худалдан авагч анх татсныг тэмдэглэнэ (буцаалтын шийдвэрт); seller өөрөө татсан нь орохгүй.
  if (row.sellerUser !== session.sub) await markFirstDownload(session.sub, row.id);
  const ascii = file.fileName.replace(/[^\x20-\x7e]/g, "_");
  return new NextResponse(new Uint8Array(file.data), {
    headers: {
      "Content-Type": "application/octet-stream",
      "Content-Length": String(file.data.length),
      "Content-Disposition": `attachment; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(file.fileName)}`,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, no-store",
    },
  });
}
