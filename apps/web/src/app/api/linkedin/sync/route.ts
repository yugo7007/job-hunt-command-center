import { NextResponse } from "next/server";
import { JobMatcher, type MatchResult } from "ai-engine";
import {
  LinkedInEmailAlertsSource,
  generateJobHash,
  type JobResult,
  type ScanConfig,
} from "job-scanner";
import { createAdminSupabaseClient, loadBaseResume } from "@/lib/server/supabase-admin";

export const runtime = "nodejs";
export const maxDuration = 60;

const DEFAULT_SCAN_CONFIG: ScanConfig = {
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
  const score = Math.min(90, 50 + matched.length * 8);
  return {
    score,
    matchedSkills: matched,
    missingSkills: [],
    reasoning: "Heuristic keyword match.",
  };
}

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

    const [{ data: cfgRow }, { data: existingRows }, { data: trackedCompanies }, baseResume] =
      await Promise.all([
        supabase
          .from("search_configs")
          .select("keywords, locations, seniority")
          .eq("active", true)
          .limit(1)
          .maybeSingle(),
        supabase.from("jobs").select("job_hash, source_url"),
        supabase.from("target_companies").select("name").eq("active", true),
        loadBaseResume(supabase),
      ]);

    const scanConfig: ScanConfig = {
      keywords: cfgRow?.keywords?.length ? cfgRow.keywords : DEFAULT_SCAN_CONFIG.keywords,
      locations: cfgRow?.locations?.length ? cfgRow.locations : DEFAULT_SCAN_CONFIG.locations,
      seniority: cfgRow?.seniority || DEFAULT_SCAN_CONFIG.seniority,
    };

    const existingHashes = new Set<string>();
    const existingUrls = new Set<string>();
    for (const row of existingRows || []) {
      if (row.job_hash) existingHashes.add(row.job_hash);
      if (row.source_url) existingUrls.add(row.source_url.trim().toLowerCase());
    }
    const trackedNames = new Set(
      (trackedCompanies || []).map((c) => c.name.toLowerCase().trim())
    );

    const source = new LinkedInEmailAlertsSource({
      clientId,
      clientSecret,
      refreshToken,
      lookbackDays: 7,
      maxEmails: 25,
    });

    const alertJobs = await source.search(scanConfig);

    const freshJobs: JobResult[] = [];
    for (const job of alertJobs) {
      if (trackedNames.has(job.company.toLowerCase().trim())) continue;
      const hash = generateJobHash(job);
      const url = job.sourceUrl.trim().toLowerCase();
      if (existingHashes.has(hash) || (url && existingUrls.has(url))) {
        continue;
      }
      existingHashes.add(hash);
      if (url) existingUrls.add(url);
      freshJobs.push(job);
    }

    const batch = freshJobs.slice(0, 15);
    const geminiApiKey = process.env.GEMINI_API_KEY;
    const matcher = geminiApiKey ? new JobMatcher(geminiApiKey) : null;

    const inserted: { id: string; title: string; company: string; match_score: number }[] = [];

    for (const job of batch) {
      let match: MatchResult;
      if (matcher) {
        try {
          match = await matcher.scoreJob(
            baseResume as unknown as Record<string, unknown>,
            `Title: ${job.title}\nCompany: ${job.company}\nLocation: ${job.location}\n\n${job.description}`
          );
        } catch {
          match = heuristicScore(job, scanConfig);
        }
      } else {
        match = heuristicScore(job, scanConfig);
      }

      const jobHash = generateJobHash(job);
      const status = match.score >= 65 ? "new" : "dismissed";
      const { data: created, error } = await supabase
        .from("jobs")
        .insert({
          title: job.title,
          company: job.company,
          location: job.location,
          description: job.description,
          source_url: job.sourceUrl,
          source_name: job.sourceName,
          match_score: match.score,
          status,
          job_hash: jobHash,
          raw_data: {
            ...job.rawData,
            ai_match: match,
          },
          found_at: new Date().toISOString(),
        })
        .select("id, title, company, match_score")
        .single();

      if (!error && created && status === "new") {
        inserted.push(created);
      }
    }

    return NextResponse.json({
      ok: true,
      foundCount: alertJobs.length,
      insertedCount: inserted.length,
      skippedCount: alertJobs.length - inserted.length,
      jobs: inserted,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "LinkedIn alerts sync failed.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
