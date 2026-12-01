"use server";

// Seller болох хүсэлт — алдааг ШИДЭХГҮЙ, { errors } / { ok } утгаар буцаана.
import { revalidatePath } from "next/cache";
import { currentSession } from "@/lib/auth/current";
import { createSellerApplication } from "@/lib/seller/store";
import { validateApplication, type ApplicationErrors } from "@/lib/seller/validate";

/** values — алдаатай үед бичсэн зүйл алдагдахгүйн тулд формд буцаана (React форм action-ы дараа reset хийдэг). */
export type ApplyState = { ok?: true; errors?: ApplicationErrors; failed?: "login" | "server"; values?: Record<string, string> };

export async function applySeller(_prev: ApplyState, formData: FormData): Promise<ApplyState> {
  const session = await currentSession();
  if (!session) return { failed: "login" };
  const values = Object.fromEntries([...formData.entries()].filter(([, v]) => typeof v === "string").map(([k, v]) => [k, String(v).slice(0, 1000)]));
  const result = validateApplication(values);
  if (!result.ok) return { errors: result.errors, values };
  try {
    await createSellerApplication(session, result.value);
  } catch (error) {
    console.error("[seller] хүсэлт хадгалж чадсангүй:", error instanceof Error ? error.message : error);
    return { failed: "server", values };
  }
  revalidatePath("/[locale]/seller", "page");
  return { ok: true };
}
