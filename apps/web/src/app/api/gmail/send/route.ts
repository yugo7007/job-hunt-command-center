import { NextResponse } from "next/server";
import { GmailClient } from "gmail-client";
import { createAdminSupabaseClient } from "@/lib/server/supabase-admin";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const clientId = process.env.GMAIL_CLIENT_ID;
    const clientSecret = process.env.GMAIL_CLIENT_SECRET;
    const refreshToken = process.env.GMAIL_REFRESH_TOKEN;

    if (!clientId || !clientSecret || !refreshToken) {
      return NextResponse.json(
        { error: "Gmail OAuth credentials (GMAIL_CLIENT_ID, GMAIL_CLIENT_SECRET, GMAIL_REFRESH_TOKEN) are not configured." },
        { status: 400 }
      );
    }

    const body = (await request.json()) as {
      jobId?: string;
      applicationId?: string | null;
      to?: string;
      subject?: string;
      bodyHtml?: string;
    };

    if (!body.to?.trim() || !body.subject?.trim() || !body.bodyHtml?.trim()) {
      return NextResponse.json(
        { error: "Recipient (to), subject, and body are required." },
        { status: 400 }
      );
    }

    const gmail = new GmailClient(clientId, clientSecret, refreshToken);
    const messageId = await gmail.sendEmail(
      body.to.trim(),
      body.subject.trim(),
      body.bodyHtml
    );

    const { supabase } = createAdminSupabaseClient();
    let appId = body.applicationId || null;

    if (!appId && body.jobId) {
      const { data: existingApp } = await supabase
        .from("applications")
        .select("id")
        .eq("job_id", body.jobId)
        .maybeSingle();
      appId = existingApp?.id ?? null;
    }

    if (appId) {
      await supabase.from("email_threads").insert({
        application_id: appId,
        gmail_thread_id: messageId,
        subject: body.subject.trim(),
        last_message_preview: body.bodyHtml.replace(/<[^>]+>/g, " ").trim().slice(0, 200),
        direction: "outbound",
        last_updated: new Date().toISOString(),
      });
    }

    return NextResponse.json({ ok: true, messageId });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to send email.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
