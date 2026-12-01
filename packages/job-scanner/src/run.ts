import fs from "fs";
import path from "path";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { JobMatcher, ResumeTailor, type MatchResult } from "ai-engine";
import { PDFGenerator, mergeTailoredResume } from "pdf-generator";
import { TelegramNotifier } from "telegram-bot";
import { JobScanner } from "./scanner";
import { generateJobHash } from "./deduplicator";
import { preRankJobs } from "./utils";
import type { JobResult, ScanConfig } from "./types";

const RESUMES_BUCKET = "resumes";
const BASE_RESUME_STORAGE_PATH = "base/base-resume.json";
const SERPAPI_COOLDOWN_PATH = "meta/serpapi-last-run.json";
const SERPAPI_COOLDOWN_MS = 22 * 60 * 60 * 1000; // Once per ~24h (safe for 100-250/mo free credits)

const DEFAULT_CONFIG: ScanConfig = {
  keywords: [
    "System Engineer",
    "RF Engineer",
    "Embedded Systems Engineer",
    "Board Design Engineer",
    "PCB Design Engineer",
  ],
  locations: [
    "Tel Aviv",
    "Herzliya",
    "Kfar Saba",
    "Rishon LeZion",
    "Rehovot",
    "Ness Ziona",
    "Ashdod",
    "Raanana",
    "Petah Tikva",
    "Netanya",
  ],
  seniority: "junior",
};

const FALLBACK_CANDIDATE_PROFILE: Record<string, unknown> = {
  degree: "B.Sc. in Electrical & Computer Engineering (2024)",
  specialization: "VLSI, Communication, Information & Cyber",
  experience: [
    "Unit 8200 IDF (2017-2020): Technology Lead for R&D and cyber solutions; Python/Bash/PowerShell automation; multidisciplinary system design & integration",
  ],
  projects: [
    "Isolated Flyback Power Supply: OrCAD PSpice simulation, Cadence Allegro PCB layout, hand-soldered and lab-validated prototype",
  ],
  skills: [
    "Wireless Tx/Rx system design",
    "Signal processing",
    "RF & Electromagnetic Fields",
    "Analog & Digital Circuits",
    "PCB Layout (Cadence Allegro)",
    "OrCAD PSpice",
    "Python",
    "C#",
    "Bash",
    "PowerShell",
    "MATLAB",
    "SQL",
    "Wireshark",
  ],
  targetRoles: DEFAULT_CONFIG.keywords,
  seniority: "Junior (0-3 years)",
  location: "Central Israel",
};

function loadRootEnvLocal(): void {
  const candidates = [
    path.resolve(process.cwd(), ".env.local"),
    path.resolve(process.cwd(), "../../.env.local"),
    path.resolve(process.cwd(), "../../apps/web/.env.local"),
  ];

  for (const filePath of candidates) {
    if (!fs.existsSync(filePath)) continue;
    const content = fs.readFileSync(filePath, "utf8");
    for (const line of content.split(/\r?\n/)) {
      if (!line || line.trim().startsWith("#") || !line.includes("=")) continue;
      const idx = line.indexOf("=");
      const key = line.slice(0, idx).trim();
      const val = line.slice(idx + 1).trim().replace(/^["']|["']$/g, "");
      if (key && !(key in process.env)) {
        process.env[key] = val;
      }
    }
  }
}

async function loadCandidateProfile(
  supabase: SupabaseClient | null
): Promise<{ profile: Record<string, unknown>; isFullResume: boolean }> {
  const resumeCandidates = [
    path.resolve(process.cwd(), "data/base-resume.json"),
    path.resolve(process.cwd(), "../../data/base-resume.json"),
  ];

  for (const p of resumeCandidates) {
    if (fs.existsSync(p)) {
      console.log(`Loaded candidate profile from ${path.basename(p)}`);
      return {
        profile: JSON.parse(fs.readFileSync(p, "utf8")) as Record<string, unknown>,
        isFullResume: true,
      };
    }
  }

  if (supabase) {
    try {
      const { data, error } = await supabase.storage
        .from(RESUMES_BUCKET)
        .download(BASE_RESUME_STORAGE_PATH);
      if (!error && data) {
        const text = await data.text();
        console.log("Loaded candidate profile from Supabase Storage");
        return {
          profile: JSON.parse(text) as Record<string, unknown>,
          isFullResume: true,
        };
      }
    } catch {
      // Fall through
    }
  }

  if (process.env.BASE_RESUME_JSON) {
    console.log("Loaded candidate profile from BASE_RESUME_JSON secret");
    return {
      profile: JSON.parse(process.env.BASE_RESUME_JSON) as Record<string, unknown>,
      isFullResume: true,
    };
  }

  console.log("Using built-in anonymized engineering profile for scoring");
  return { profile: FALLBACK_CANDIDATE_PROFILE, isFullResume: false };
}

async function shouldRunSerpApiToday(supabase: SupabaseClient | null): Promise<boolean> {
  if (process.env.FORCE_SERPAPI === "true") return true;
  if (!supabase) return true;

  try {
    const { data, error } = await supabase.storage
      .from(RESUMES_BUCKET)
      .download(SERPAPI_COOLDOWN_PATH);
    if (error || !data) return true;

    const parsed = JSON.parse(await data.text()) as { lastRunAt?: string };
    if (!parsed.lastRunAt) return true;

    const elapsedMs = Date.now() - new Date(parsed.lastRunAt).getTime();
    if (elapsedMs < SERPAPI_COOLDOWN_MS) {
      const hoursAgo = (elapsedMs / (60 * 60 * 1000)).toFixed(1);
      console.log(
        `[SerpAPI] Daily cooldown active (last ran ${hoursAgo}h ago); skipping to preserve free-tier credits.`
      );
      return false;
    }
  } catch {
    return true;
  }

  return true;
}

async function recordSerpApiRun(supabase: SupabaseClient | null): Promise<void> {
  if (!supabase) return;
  try {
    await supabase.storage.from(RESUMES_BUCKET).upload(
      SERPAPI_COOLDOWN_PATH,
      Buffer.from(JSON.stringify({ lastRunAt: new Date().toISOString() }), "utf8"),
      { contentType: "application/json", upsert: true }
    );
  } catch {
    // Non-fatal
  }
}

function heuristicScore(job: JobResult, config: ScanConfig): MatchResult {
  const text = `${job.title} ${job.description}`.toLowerCase();
  const terms = [
    ...config.keywords,
    "python",
    "c#",
    "embedded",
    "hardware",
    "pcb",
    "rf",
    "signal",
    "system",
    "electronics",
  ];
  const matched = Array.from(new Set(terms.filter((t) => text.includes(t.toLowerCase()))));
  const score = Math.min(90, 45 + matched.length * 8);
  return {
    score,
    matchedSkills: matched,
    missingSkills: [],
    reasoning: "Heuristic keyword match (Gemini API key not configured).",
  };
}

async function main() {
  loadRootEnvLocal();

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const geminiApiKey = process.env.GEMINI_API_KEY;
  const serpApiKey = process.env.SERPAPI_KEY;
  const gmailClientId = process.env.GMAIL_CLIENT_ID;
  const gmailClientSecret = process.env.GMAIL_CLIENT_SECRET;
  const gmailRefreshToken = process.env.GMAIL_REFRESH_TOKEN;
  const telegramBotToken = process.env.TELEGRAM_BOT_TOKEN;
  const telegramChatId = process.env.TELEGRAM_CHAT_ID;
  const maxJobsPerRun = Number(process.env.MAX_JOBS_PER_RUN || 50);

  const notifier =
    telegramBotToken && telegramChatId
      ? new TelegramNotifier(telegramBotToken, telegramChatId)
      : null;

  const supabase =
    supabaseUrl && serviceRoleKey ? createClient(supabaseUrl, serviceRoleKey) : null;

  let scanConfig: ScanConfig = DEFAULT_CONFIG;
  let targetCompanies: { name: string; careerUrl: string }[] | undefined;
  const existingHashes = new Set<string>();
  const existingUrls = new Set<string>();

  if (supabase) {
    const [{ data: cfgRow }, { data: companyRows }, { data: hashRows }] = await Promise.all([
      supabase
        .from("search_configs")
        .select("keywords, locations, seniority")
        .eq("active", true)
        .limit(1)
        .maybeSingle(),
      supabase
        .from("target_companies")
        .select("name, career_page_url")
        .eq("active", true),
      supabase.from("jobs").select("job_hash, source_url"),
    ]);

    if (cfgRow) {
      scanConfig = {
        keywords: cfgRow.keywords?.length ? cfgRow.keywords : DEFAULT_CONFIG.keywords,
        locations: cfgRow.locations?.length ? cfgRow.locations : DEFAULT_CONFIG.locations,
        seniority: cfgRow.seniority || "junior",
      };
    }

    if (companyRows && companyRows.length > 0) {
      targetCompanies = companyRows
        .filter((c) => c.career_page_url)
        .map((c) => ({ name: c.name, careerUrl: c.career_page_url as string }));
    }

    for (const row of hashRows || []) {
      if (row.job_hash) existingHashes.add(row.job_hash);
      if (row.source_url) existingUrls.add(row.source_url.trim().toLowerCase());
    }
    console.log(
      `Loaded ${existingHashes.size} existing/dismissed hash(es) and ${existingUrls.size} URL(s) from Supabase`
    );
  } else {
    console.log("Supabase credentials not set; running scanner in dry-run mode.");
  }

  const gmail =
    gmailClientId && gmailClientSecret && gmailRefreshToken
      ? {
          clientId: gmailClientId,
          clientSecret: gmailClientSecret,
          refreshToken: gmailRefreshToken,
        }
      : undefined;

  let activeSerpApiKey: string | undefined;
  if (serpApiKey) {
    const allowSerp = await shouldRunSerpApiToday(supabase);
    if (allowSerp) {
      activeSerpApiKey = serpApiKey;
    }
  }

  const scanner = new JobScanner({
    serpApiKey: activeSerpApiKey,
    targetCompanies,
    gmail,
    includeLinkedInAlertStubs: process.env.INCLUDE_LINKEDIN_ALERT_STUBS === "true",
  });
  const newJobs = await scanner.scan(scanConfig, existingHashes, existingUrls);

  const serpSource = scanner.getSerpApiSource();
  if (serpSource && serpSource.lastRunStats.queriesSucceeded > 0) {
    await recordSerpApiRun(supabase);
  }

  if (newJobs.length === 0) {
    console.log("No new jobs to score or insert.");
    return;
  }

  const rankedJobs = preRankJobs(newJobs, scanConfig);
  const jobsToProcess = rankedJobs.slice(0, maxJobsPerRun);
  if (rankedJobs.length > maxJobsPerRun) {
    console.log(
      `Pre-ranked ${rankedJobs.length} jobs; processing top ${maxJobsPerRun} (${rankedJobs.length - maxJobsPerRun} deferred to next hourly run).`
    );
  }

  const { profile, isFullResume } = await loadCandidateProfile(supabase);
  const matcher = geminiApiKey ? new JobMatcher(geminiApiKey) : null;
  const tailor = geminiApiKey && isFullResume ? new ResumeTailor(geminiApiKey) : null;
  const pdfGenerator = new PDFGenerator();
  const targetCompanyNames = new Set(
    (targetCompanies || []).map((c) => c.name.toLowerCase().trim())
  );

  const minDisplayMatchScore = Number(process.env.MIN_MATCH_SCORE || 65);
  const savedSummary: {
    score: number;
    title: string;
    company: string;
    source: string;
    status: string;
  }[] = [];

  for (let idx = 0; idx < jobsToProcess.length; idx++) {
    const job = jobsToProcess[idx];
    if (matcher && idx > 0) {
      await new Promise((r) => setTimeout(r, 250));
    }
    let match: MatchResult;
    if (matcher) {
      try {
        match = await matcher.scoreJob(
          profile,
          `Title: ${job.title}\nCompany: ${job.company}\nLocation: ${job.location}\n\n${job.description}`
        );
      } catch (err) {
        console.warn(`[AI] Scoring failed for "${job.title}", using heuristic:`, err);
        match = heuristicScore(job, scanConfig);
      }
    } else {
      match = heuristicScore(job, scanConfig);
    }

    const jobHash = generateJobHash(job);
    const initialStatus = match.score >= minDisplayMatchScore ? "new" : "dismissed";

    if (supabase) {
      const { data: insertedJob, error } = await supabase
        .from("jobs")
        .insert({
          title: job.title,
          company: job.company,
          location: job.location,
          description: job.description,
          source_url: job.sourceUrl,
          source_name: job.sourceName,
          match_score: match.score,
          status: initialStatus,
          job_hash: jobHash,
          raw_data: {
            ...job.rawData,
            ai_match: match,
          },
          found_at: new Date().toISOString(),
        })
        .select("id")
        .single();

      if (error || !insertedJob) {
        console.error(`[DB] Insert error for "${job.title}":`, error?.message);
        continue;
      }

      if (initialStatus === "new") {
        // Auto-tailor resume PDF only for high-scoring matches (> 80%) that include a full job description
        const hasFullDescription = (job.description || "").trim().length >= 250;
        if (match.score > 80 && tailor && hasFullDescription) {
          try {
            const tailored = await tailor.tailorResume(
              profile,
              job.description || `${job.title} at ${job.company}`,
              job.title,
              job.company
            );
            const merged = mergeTailoredResume(profile, tailored);
            const pdfBuffer = await pdfGenerator.generateResumePDF(merged);
            const storagePath = `tailored/${insertedJob.id}/${Date.now()}.pdf`;

            const { error: uploadErr } = await supabase.storage
              .from(RESUMES_BUCKET)
              .upload(storagePath, pdfBuffer, {
                contentType: "application/pdf",
                upsert: true,
              });

            await supabase.from("resumes").insert({
              job_id: insertedJob.id,
              tailored_content: merged,
              pdf_storage_path: uploadErr ? null : storagePath,
              changes_made: {
                keywordsAdded: tailored.keywordsAdded,
                changesSummary: tailored.changesSummary,
              },
            });

            console.log(`[Resume] Auto-tailored PDF saved for "${job.title}" (${match.score}%)`);
          } catch (tailorErr) {
            console.warn(`[Resume] Auto-tailor failed for "${job.title}":`, tailorErr);
          }
        }

        // Send instant Telegram alert for hot matches (>=85%) or watched target companies
        if (notifier) {
          try {
            if (match.score >= 85) {
              await notifier.sendHotMatch({
                jobId: insertedJob.id,
                title: job.title,
                company: job.company,
                location: job.location,
                matchScore: match.score,
                sourceUrl: job.sourceUrl,
              });
            } else if (targetCompanyNames.has(job.company.toLowerCase().trim())) {
              await notifier.sendTargetCompanyAlert({
                jobId: insertedJob.id,
                title: job.title,
                company: job.company,
                location: job.location,
                sourceUrl: job.sourceUrl,
              });
            }
          } catch (notifyErr) {
            console.warn(`[Telegram] Alert failed for "${job.title}":`, notifyErr);
          }
        }
      }
    }

    savedSummary.push({
      score: match.score,
      title: job.title,
      company: job.company,
      source: job.sourceName,
      status: initialStatus,
    });
  }

  savedSummary.sort((a, b) => b.score - a.score);
  const shownCount = savedSummary.filter((s) => s.status === "new").length;
  const hiddenCount = savedSummary.length - shownCount;
  console.log(
    `\nProcessed ${savedSummary.length} job(s)${supabase ? " to Supabase" : " (dry-run)"} — ${shownCount} shown in New Matches (>=${minDisplayMatchScore}%), ${hiddenCount} auto-dismissed (<${minDisplayMatchScore}%):`
  );
  for (const item of savedSummary) {
    console.log(
      `  [${item.score}%] [${item.status}] ${item.title} @ ${item.company} (${item.source})`
    );
  }
}

main().catch((err) => {
  console.error("Scanner failed:", err);
  process.exit(1);
});
