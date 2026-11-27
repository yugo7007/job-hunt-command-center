import fs from "fs";
import path from "path";
import { createClient } from "@supabase/supabase-js";
import { GmailClient } from "gmail-client";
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

  if (!supabaseUrl || !serviceRoleKey) {
    console.log("Supabase credentials not set; skipping weekly report.");
    return;
  }

  const supabase = createClient(supabaseUrl, serviceRoleKey);
  const weekAgoIso = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();

  const [
    { data: applications },
    { data: jobsThisWeek },
    { count: resumesThisWeek },
  ] = await Promise.all([
    supabase
      .from("applications")
      .select("id, status, applied_at, jobs(company)"),
    supabase
      .from("jobs")
      .select("id, company, match_score")
      .gte("found_at", weekAgoIso)
      .neq("status", "dismissed"),
    supabase
      .from("resumes")
      .select("*", { count: "exact", head: true })
      .gte("created_at", weekAgoIso),
  ]);

  const appList = applications || [];
  const totalApplications = appList.length;
  const newThisWeek = appList.filter(
    (a) => a.applied_at && a.applied_at >= weekAgoIso
  ).length;
  const interviews = appList.filter(
    (a) => a.status === "interview" || a.status === "offer"
  ).length;
  const responded = appList.filter(
    (a) => a.status === "interview" || a.status === "offer" || a.status === "rejected"
  ).length;
  const responseRate =
    totalApplications > 0 ? Math.round((responded / totalApplications) * 100) : 0;

  const companyCounts = new Map<string, number>();
  for (const app of appList) {
    const jobRel = Array.isArray(app.jobs) ? app.jobs[0] : app.jobs;
    const company = jobRel?.company;
    if (company) {
      companyCounts.set(company, (companyCounts.get(company) ?? 0) + 1);
    }
  }
  if (companyCounts.size === 0) {
    for (const j of jobsThisWeek || []) {
      if (j.company) {
        companyCounts.set(j.company, (companyCounts.get(j.company) ?? 0) + 1);
      }
    }
  }
  const topCompanies = Array.from(companyCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([name]) => name);

  const report = {
    totalApplications,
    newThisWeek,
    newJobsThisWeek: (jobsThisWeek || []).length,
    interviews,
    responseRate,
    tailoredResumesThisWeek: resumesThisWeek ?? 0,
    topCompanies: topCompanies.length > 0 ? topCompanies : ["No applications yet"],
  };

  console.log("Weekly Report Summary:", JSON.stringify(report, null, 2));

  const botToken = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;
  if (botToken && chatId) {
    await new TelegramNotifier(botToken, chatId).sendWeeklyReport(report);
    console.log("Weekly report sent to Telegram.");
  } else {
    console.log("TELEGRAM_BOT_TOKEN / TELEGRAM_CHAT_ID not set; skipping Telegram delivery.");
  }

  const clientId = process.env.GMAIL_CLIENT_ID;
  const clientSecret = process.env.GMAIL_CLIENT_SECRET;
  const refreshToken = process.env.GMAIL_REFRESH_TOKEN;
  const recipient = process.env.REPORT_EMAIL || "Yuvalgoldner28@gmail.com";

  if (clientId && clientSecret && refreshToken) {
    const gmail = new GmailClient(clientId, clientSecret, refreshToken);
    const html = `
      <h2>Job Hunt Weekly Report</h2>
      <ul>
        <li><strong>Jobs Discovered This Week:</strong> ${report.newJobsThisWeek}</li>
        <li><strong>Total Applications:</strong> ${report.totalApplications} (${report.newThisWeek} this week)</li>
        <li><strong>Interviews:</strong> ${report.interviews}</li>
        <li><strong>Response Rate:</strong> ${report.responseRate}%</li>
        <li><strong>Tailored Resumes Created This Week:</strong> ${report.tailoredResumesThisWeek}</li>
      </ul>
      <p><strong>Top Companies:</strong> ${report.topCompanies.join(", ")}</p>
    `.trim();
    await gmail.sendEmail(recipient, "Job Hunt Command Center — Weekly Report", html);
    console.log(`Weekly report email sent to ${recipient}.`);
  } else {
    console.log("Gmail OAuth secrets not set; skipping email delivery.");
  }
}

main().catch((err) => {
  console.error("Weekly report failed:", err);
  process.exit(1);
});
