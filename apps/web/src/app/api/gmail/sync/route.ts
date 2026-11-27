import { NextResponse } from "next/server";
import { EmailResponseTracker, GmailClient } from "gmail-client";
import { TelegramNotifier } from "telegram-bot";
import { createAdminSupabaseClient } from "@/lib/server/supabase-admin";

export const runtime = "nodejs";

export async function POST() {
  try {
    const clientId = process.env.GMAIL_CLIENT_ID;
    const clientSecret = process.env.GMAIL_CLIENT_SECRET;
    const refreshToken = process.env.GMAIL_REFRESH_TOKEN;

    if (!clientId || !clientSecret || !refreshToken) {
      return NextResponse.json(
        { error: "Gmail OAuth credentials are not configured." },
        { status: 400 }
      );
    }

    const { supabase } = createAdminSupabaseClient();

    const [{ data: apps }, { data: existingThreads }] = await Promise.all([
      supabase
        .from("applications")
        .select("id, job_id, jobs(title, company)")
        .in("status", ["applied", "interview"]),
      supabase.from("email_threads").select("gmail_thread_id"),
    ]);

    const appRefs = (apps || [])
      .map((a) => {
        const jobRel = Array.isArray(a.jobs) ? a.jobs[0] : a.jobs;
        if (!jobRel) return null;
        return {
          applicationId: a.id,
          jobId: a.job_id,
          company: jobRel.company,
          title: jobRel.title,
        };
      })
      .filter((x): x is NonNullable<typeof x> => Boolean(x));

    const existingIds = new Set(
      (existingThreads || []).map((t) => t.gmail_thread_id).filter(Boolean)
    );

    const gmail = new GmailClient(clientId, clientSecret, refreshToken);
    const tracker = new EmailResponseTracker(gmail);
    const matches = await tracker.checkForCompanyResponses(appRefs, 48);

    const botToken = process.env.TELEGRAM_BOT_TOKEN;
    const chatId = process.env.TELEGRAM_CHAT_ID;
    const notifier =
      botToken && chatId ? new TelegramNotifier(botToken, chatId) : null;

    let syncedCount = 0;
    for (const match of matches) {
      if (existingIds.has(match.gmailThreadId)) continue;

      await supabase.from("email_threads").insert({
        application_id: match.matchedApplicationId,
        gmail_thread_id: match.gmailThreadId,
        subject: match.subject,
        last_message_preview: match.snippet,
        direction: "inbound",
        last_updated: new Date().toISOString(),
      });
      syncedCount += 1;

      if (notifier) {
        await notifier
          .sendEmailResponseAlert({
            company: match.company,
            subject: match.subject,
            preview: match.snippet,
          })
          .catch(() => {});
      }
    }

    return NextResponse.json({ ok: true, syncedCount, totalMatched: matches.length });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Gmail sync failed.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
