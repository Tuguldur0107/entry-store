// Entry багт Telegram мэдэгдэл (Console-тэй ИЖИЛ env: TELEGRAM_BOT_TOKEN, TELEGRAM_CHAT_ID).
// Тохируулаагүй бол чимээгүй; ХЭЗЭЭ Ч шидэхгүй — төлбөр / хүсэлтийн урсгалыг унагахгүй. Токен логт гарахгүй.
import "server-only";

export async function notifyTeam(text: string): Promise<void> {
  const token = (process.env.TELEGRAM_BOT_TOKEN ?? "").trim();
  const chatId = (process.env.TELEGRAM_CHAT_ID ?? "").trim();
  if (!token || !chatId) return;
  try {
    await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: chatId, text: `[Store] ${text}`.slice(0, 3500), disable_web_page_preview: true }),
      signal: AbortSignal.timeout(5000),
      cache: "no-store",
    });
  } catch {
    console.error("[notify] Telegram илгээгдсэнгүй");
  }
}
