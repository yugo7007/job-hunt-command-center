import fs from "fs";
import path from "path";
import { createClient } from "@supabase/supabase-js";
import { TelegramNotifier } from "./notifications";

function loadRootEnvLocal(): void {
  const candidates = [
    path.resolve(process.cwd(), ".env.local"),
    path.resolve(process.cwd(), "../../.env.local"),
  ];
  for (const filePath of candidates) {
    if (!fs.existsSync(filePath)) continue;
    for (const line of fs.readFileSync(filePath, "utf8").split(/\r?\n/)) {
      if (!line || line.trim().startsWith("#") || !line.includes("=")) continue;
      const idx = line.indexOf("=");
      const key = line.slice(0, idx).trim();
      const val = line.slice(idx + 1).trim().replace(/^["']|["']$/g, "");
      if (key && !(key in process.env)) {
        process.env[key] = val;
      }
    }
    break;
  }
}

async function main() {
  loadRootEnvLocal();

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const botToken = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;

  if (!supabaseUrl || !serviceRoleKey) {
    console.log("Supabase credentials not set; skipping daily digest.");
    return;
  }

  const supabase = createClient(supabaseUrl, serviceRoleKey);
  const sinceIso = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  const nowIso = new Date().toISOString();

  const [{ count: newJobsCount }, { data: topJobs }, { data: dueFollowUps }] =
    await Promise.all([
      supabase
        .from("jobs")
        .select("*", { count: "exact", head: true })
        .gte("found_at", sinceIso),
      supabase
        .from("jobs")
        .select("title, company, match_score")
        .eq("status", "new")
        .order("match_score", { ascending: false })
        .limit(5),
      supabase
        .from("applications")
        .select("id, applied_at, follow_up_date, jobs(title, company)")
        .in("status", ["applied", "interview"])
        .lte("follow_up_date", nowIso),
    ]);

  const digestStats = {
    newJobs: newJobsCount ?? 0,
    topMatches: (topJobs || []).map((j) => ({
      title: j.title,
      company: j.company,
      score: j.match_score ?? 0,
    })),
    pendingFollowUps: dueFollowUps?.length ?? 0,
  };

  console.log("Daily Digest Summary:", JSON.stringify(digestStats, null, 2));

  if (!botToken || !chatId) {
    console.log("TELEGRAM_BOT_TOKEN / TELEGRAM_CHAT_ID not configured; dry-run complete.");
    return;
  }

  const notifier = new TelegramNotifier(botToken, chatId);
  await notifier.sendDailyDigest(digestStats);

  for (const app of dueFollowUps || []) {
    const jobRel = Array.isArray(app.jobs) ? app.jobs[0] : app.jobs;
    if (!jobRel) continue;
    const appliedMs = app.applied_at ? new Date(app.applied_at).getTime() : Date.now();
    const appliedDaysAgo = Math.max(
      1,
      Math.round((Date.now() - appliedMs) / (1000 * 60 * 60 * 24))
    );
    await notifier.sendFollowUpReminder({
      title: jobRel.title,
      company: jobRel.company,
      appliedDaysAgo,
    });
  }

  console.log("Daily digest sent to Telegram.");
}

main().catch((err) => {
  console.error("Daily digest failed:", err);
  process.exit(1);
});
