import { NextResponse } from "next/server";
import { ResumeTailor } from "ai-engine";
import { PDFGenerator, mergeTailoredResume } from "pdf-generator";
import { TelegramNotifier, type TelegramInlineButton } from "telegram-bot";
import {
  RESUMES_BUCKET,
  createAdminSupabaseClient,
  ensureResumesBucket,
  formatKnowledgeBaseContext,
  loadBaseResume,
  loadKnowledgeBaseResumes,
} from "@/lib/server/supabase-admin";

export const runtime = "nodejs";
export const maxDuration = 60;

interface TelegramMessage {
  chat: { id: number | string };
  text?: string;
}

interface TelegramCallbackQuery {
  id: string;
  from: { id: number | string };
  message?: { chat: { id: number | string } };
  data?: string;
}

interface TelegramUpdate {
  message?: TelegramMessage;
  callback_query?: TelegramCallbackQuery;
}

function escapeHtml(text: string): string {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function buildJobButtons(jobId: string, sourceUrl?: string | null): TelegramInlineButton[][] {
  const rows: TelegramInlineButton[][] = [
    [
      { text: "✅ Apply", callback_data: `apply:${jobId}` },
      { text: "📝 Resume", callback_data: `resume:${jobId}` },
      { text: "✖ Dismiss", callback_data: `dismiss:${jobId}` },
    ],
  ];
  if (sourceUrl && /^https?:\/\//i.test(sourceUrl)) {
    rows.push([{ text: "🔗 Open Posting", url: sourceUrl }]);
  }
  return rows;
}

async function handleApply(
  supabase: ReturnType<typeof createAdminSupabaseClient>["supabase"],
  jobId: string
): Promise<string> {
  const { data: job, error } = await supabase
    .from("jobs")
    .select("id, title, company, raw_data")
    .eq("id", jobId)
    .single();
  if (error || !job) return "Job not found.";

  const nowIso = new Date().toISOString();
  await supabase.from("jobs").update({ status: "applied" }).eq("id", jobId);

  const { data: existingApp } = await supabase
    .from("applications")
    .select("id, applied_at")
    .eq("job_id", jobId)
    .maybeSingle();

  if (existingApp) {
    await supabase
      .from("applications")
      .update({
        status: "applied",
        last_activity: nowIso,
        applied_at: existingApp.applied_at ?? nowIso,
      })
      .eq("id", existingApp.id);
  } else {
    const rawData = (job.raw_data as Record<string, unknown>) || {};
    await supabase.from("applications").insert({
      job_id: jobId,
      status: "applied",
      notes: typeof rawData.notes === "string" ? rawData.notes : "",
      follow_up_date:
        typeof rawData.follow_up_date === "string" ? rawData.follow_up_date : null,
      applied_at: nowIso,
      last_activity: nowIso,
    });
  }

  return `✅ Marked <b>${escapeHtml(job.title)}</b> @ <b>${escapeHtml(job.company)}</b> as <b>Applied</b>.`;
}

async function handleDismiss(
  supabase: ReturnType<typeof createAdminSupabaseClient>["supabase"],
  jobId: string
): Promise<string> {
  const { data: job, error } = await supabase
    .from("jobs")
    .select("id, title, company")
    .eq("id", jobId)
    .single();
  if (error || !job) return "Job not found.";

  await supabase.from("jobs").update({ status: "dismissed" }).eq("id", jobId);
  return `✖ Dismissed <b>${escapeHtml(job.title)}</b> @ <b>${escapeHtml(job.company)}</b>.`;
}

async function handleTailorResume(
  supabase: ReturnType<typeof createAdminSupabaseClient>["supabase"],
  hasServiceRole: boolean,
  jobId: string,
  originUrl: string
): Promise<string> {
  const geminiApiKey = process.env.GEMINI_API_KEY;
  if (!geminiApiKey) return "GEMINI_API_KEY is not configured.";

  const { data: job, error } = await supabase
    .from("jobs")
    .select("id, title, company, description")
    .eq("id", jobId)
    .single();
  if (error || !job) return "Job not found.";

  const [baseResume, kbItems] = await Promise.all([
    loadBaseResume(supabase),
    hasServiceRole ? loadKnowledgeBaseResumes(supabase) : Promise.resolve([]),
  ]);
  const tailored = await new ResumeTailor(geminiApiKey).tailorResume(
    baseResume,
    job.description || `${job.title} at ${job.company}`,
    job.title,
    job.company,
    formatKnowledgeBaseContext(kbItems)
  );
  const merged = mergeTailoredResume(baseResume, tailored);
  const pdfBuffer = await new PDFGenerator().generateResumePDF(merged);

  let storagePath: string | null = null;
  if (hasServiceRole) {
    await ensureResumesBucket(supabase);
    const key = `tailored/${job.id}/${Date.now()}.pdf`;
    const { error: upErr } = await supabase.storage
      .from(RESUMES_BUCKET)
      .upload(key, pdfBuffer, { contentType: "application/pdf", upsert: true });
    if (!upErr) storagePath = key;
  }

  const { data: inserted } = await supabase
    .from("resumes")
    .insert({
      job_id: job.id,
      tailored_content: merged,
      pdf_storage_path: storagePath,
      changes_made: {
        keywordsAdded: tailored.keywordsAdded,
        changesSummary: tailored.changesSummary,
      },
    })
    .select("id")
    .single();

  if (!inserted) return "Failed to save tailored resume.";

  const baseAppUrl = process.env.NEXT_PUBLIC_APP_URL || originUrl;
  return `📝 <b>Tailored Resume Ready!</b>\n<b>${escapeHtml(job.title)}</b> @ ${escapeHtml(
    job.company
  )}\n\n<a href="${baseAppUrl}/api/resumes/${inserted.id}/pdf">⬇ Download PDF</a>`;
}

async function findJobIdByPrefix(
  supabase: ReturnType<typeof createAdminSupabaseClient>["supabase"],
  prefix: string
): Promise<string | null> {
  const clean = prefix.trim().toLowerCase();
  if (!clean) return null;
  const { data } = await supabase
    .from("jobs")
    .select("id")
    .neq("status", "dismissed")
    .order("found_at", { ascending: false })
    .limit(100);

  const match = (data || []).find((r) => r.id.toLowerCase().startsWith(clean));
  return match?.id ?? null;
}

export async function POST(request: Request) {
  try {
    const botToken = process.env.TELEGRAM_BOT_TOKEN;
    const allowedChatId = process.env.TELEGRAM_CHAT_ID;
    const webhookSecret = process.env.TELEGRAM_WEBHOOK_SECRET;

    if (!botToken || !allowedChatId) {
      return NextResponse.json({ ok: true, ignored: "Telegram not configured" });
    }

    if (webhookSecret) {
      const incomingSecret = request.headers.get("x-telegram-bot-api-secret-token");
      if (incomingSecret !== webhookSecret) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
      }
    }

    const update = (await request.json()) as TelegramUpdate;
    const incomingChatId = String(
      update.callback_query?.message?.chat.id ??
        update.callback_query?.from.id ??
        update.message?.chat.id ??
        ""
    );

    if (incomingChatId !== String(allowedChatId)) {
      return NextResponse.json({ ok: true, ignored: "Unauthorized chat" });
    }

    const notifier = new TelegramNotifier(botToken, allowedChatId);
    const { supabase, hasServiceRole } = createAdminSupabaseClient();
    const originUrl = new URL(request.url).origin;
    const dashboardUrl = process.env.NEXT_PUBLIC_APP_URL || originUrl;

    // 1. Inline Button Callback
    if (update.callback_query?.data) {
      const cq = update.callback_query;
      const [action, jobId] = (cq.data || "").split(":");

      if (action === "apply" && jobId) {
        const reply = await handleApply(supabase, jobId);
        await notifier.answerCallbackQuery(cq.id, "Marked as Applied");
        await notifier.sendMessage(reply);
      } else if (action === "dismiss" && jobId) {
        const reply = await handleDismiss(supabase, jobId);
        await notifier.answerCallbackQuery(cq.id, "Dismissed");
        await notifier.sendMessage(reply);
      } else if (action === "resume" && jobId) {
        await notifier.answerCallbackQuery(cq.id, "Tailoring resume PDF...");
        const reply = await handleTailorResume(supabase, hasServiceRole, jobId, originUrl);
        await notifier.sendMessage(reply);
      } else {
        await notifier.answerCallbackQuery(cq.id);
      }

      return NextResponse.json({ ok: true });
    }

    // 2. Text Commands
    const text = (update.message?.text || "").trim();
    if (!text) return NextResponse.json({ ok: true });

    const [rawCmd, ...args] = text.split(/\s+/);
    const cmd = rawCmd.toLowerCase().split("@")[0];

    if (cmd === "/start" || cmd === "/help") {
      await notifier.sendMessage(
        [
          "🤖 <b>Job Hunt Command Center</b>",
          "",
          "/new — Latest 5 new matches",
          "/top — Top 5 highest-scoring jobs",
          "/status — Application pipeline stats",
          "/companies — Watched target companies",
          "/addcompany &lt;Name&gt; &lt;URL&gt; — Watch a company",
          "/apply &lt;id&gt; — Mark job applied",
          "/resume &lt;id&gt; — Generate tailored PDF",
          "/dismiss &lt;id&gt; — Dismiss a job",
          "",
          `<a href="${dashboardUrl}/dashboard">Open Dashboard →</a>`,
        ].join("\n")
      );
    } else if (cmd === "/new" || cmd === "/top") {
      const query = supabase
        .from("jobs")
        .select("id, title, company, location, match_score, source_url")
        .neq("status", "dismissed")
        .limit(5);

      const { data: jobs } =
        cmd === "/new"
          ? await query.eq("status", "new").order("found_at", { ascending: false })
          : await query.order("match_score", { ascending: false });

      if (!jobs || jobs.length === 0) {
        await notifier.sendMessage("No matching jobs found yet.");
      } else {
        for (const j of jobs) {
          await notifier.sendMessage(
            `⭐ <b>${j.match_score}%</b> — <b>${escapeHtml(j.title)}</b>\n🏢 ${escapeHtml(
              j.company
            )} · 📍 ${escapeHtml(j.location || "Israel")}\n<code>${j.id.slice(0, 8)}</code>`,
            { replyMarkup: { inline_keyboard: buildJobButtons(j.id, j.source_url) } }
          );
        }
      }
    } else if (cmd === "/status") {
      const [{ data: jobs }, { count: resumeCount }] = await Promise.all([
        supabase.from("jobs").select("status").neq("status", "dismissed"),
        supabase.from("resumes").select("*", { count: "exact", head: true }),
      ]);

      const counts: Record<string, number> = {
        new: 0,
        reviewing: 0,
        applied: 0,
        interview: 0,
        offer: 0,
        rejected: 0,
      };
      for (const j of jobs || []) {
        if (j.status in counts) counts[j.status] += 1;
      }

      await notifier.sendMessage(
        [
          "📊 <b>Pipeline Status</b>",
          "",
          `🆕 New Matches: <b>${counts.new}</b>`,
          `👀 Reviewing: <b>${counts.reviewing}</b>`,
          `📤 Applied: <b>${counts.applied}</b>`,
          `🎤 Interviews: <b>${counts.interview}</b>`,
          `🏆 Offers: <b>${counts.offer}</b>`,
          `📝 Tailored Resumes: <b>${resumeCount ?? 0}</b>`,
          "",
          `<a href="${dashboardUrl}/dashboard">Open Kanban →</a>`,
        ].join("\n")
      );
    } else if (cmd === "/companies") {
      const { data: companies } = await supabase
        .from("target_companies")
        .select("name, career_page_url, active")
        .order("created_at", { ascending: true });

      if (!companies || companies.length === 0) {
        await notifier.sendMessage("No target companies configured.");
      } else {
        const lines = companies.map(
          (c) => `• <b>${escapeHtml(c.name)}</b> (${c.active ? "active" : "paused"})`
        );
        await notifier.sendMessage(`🏢 <b>Target Companies</b>\n\n${lines.join("\n")}`);
      }
    } else if (cmd === "/addcompany") {
      const name = args[0];
      const url = args[1] || "";
      if (!name) {
        await notifier.sendMessage("Usage: <code>/addcompany CompanyName https://careers-url</code>");
      } else {
        await supabase
          .from("target_companies")
          .insert({ name, career_page_url: url || null, active: true });
        await notifier.sendMessage(`✅ Added <b>${escapeHtml(name)}</b> to your target companies watchlist.`);
      }
    } else if (cmd === "/apply" || cmd === "/dismiss" || cmd === "/resume") {
      const prefix = args[0] || "";
      const jobId = await findJobIdByPrefix(supabase, prefix);
      if (!jobId) {
        await notifier.sendMessage(`Could not find a job starting with <code>${escapeHtml(prefix)}</code>.`);
      } else if (cmd === "/apply") {
        await notifier.sendMessage(await handleApply(supabase, jobId));
      } else if (cmd === "/dismiss") {
        await notifier.sendMessage(await handleDismiss(supabase, jobId));
      } else {
        await notifier.sendMessage("⏳ Tailoring resume PDF...");
        await notifier.sendMessage(
          await handleTailorResume(supabase, hasServiceRole, jobId, originUrl)
        );
      }
    } else {
      await notifier.sendMessage("Unknown command. Send /help to see available commands.");
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[TelegramWebhook] Error:", err);
    return NextResponse.json({ ok: true });
  }
}
