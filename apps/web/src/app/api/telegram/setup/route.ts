import { NextResponse } from "next/server";
import { TelegramNotifier } from "telegram-bot";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const botToken = process.env.TELEGRAM_BOT_TOKEN;
    const chatId = process.env.TELEGRAM_CHAT_ID;

    if (!botToken || !chatId) {
      return NextResponse.json(
        { error: "TELEGRAM_BOT_TOKEN and TELEGRAM_CHAT_ID must be set in environment variables." },
        { status: 400 }
      );
    }

    const body = (await request.json().catch(() => ({}))) as { action?: string };
    const notifier = new TelegramNotifier(botToken, chatId);

    if (body.action === "webhook") {
      const origin = process.env.NEXT_PUBLIC_APP_URL || new URL(request.url).origin;
      const webhookUrl = `${origin.replace(/\/$/, "")}/api/telegram/webhook`;
      await notifier.setWebhook(webhookUrl, process.env.TELEGRAM_WEBHOOK_SECRET);
      return NextResponse.json({ ok: true, webhookUrl });
    }

    await notifier.sendMessage(
      "✅ <b>Job Hunt Command Center</b> connected!\n\nTry sending /top or /status from your phone."
    );
    return NextResponse.json({ ok: true, tested: true });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Telegram setup failed.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
