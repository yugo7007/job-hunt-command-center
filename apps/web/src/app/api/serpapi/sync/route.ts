import { NextResponse } from "next/server";
import { JobMatcher, type MatchResult } from "ai-engine";
import {
  SerpAPISource,
  deduplicateJobs,
  generateJobHash,
  preRankJobs,
  type JobResult,
  type ScanConfig,
} from "job-scanner";
import {
  RESUMES_BUCKET,
  createAdminSupabaseClient,
  ensureResumesBucket,
  loadBaseResume,
} from "@/lib/server/supabase-admin";

export const runtime = "nodejs";
export const maxDuration = 60;

const SERPAPI_COOLDOWN_PATH = "meta/serpapi-last-run.json";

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
  const score = Math.min(90, 45 + matched.length * 8);
  return {
    score,
    matchedSkills: matched,
    missingSkills: [],
    reasoning: "Heuristic keyword match.",
  };
}

export async function POST() {
  try {
    const serpApiKey = process.env.SERPAPI_KEY;
    if (!serpApiKey) {
      return NextResponse.json(
        {
          error:
            "SERPAPI_KEY is not configured in server environment variables (.env.local / Vercel).",
        },
        { status: 400 }
      );
    }

    const { supabase, hasServiceRole } = createAdminSupabaseClient();

    const [{ data: cfgRow }, { data: existingRows }, baseResume] = await Promise.all([
      supabase
        .from("search_configs")
        .select("keywords, locations, seniority")
        .eq("active", true)
        .limit(1)
        .maybeSingle(),
      supabase.from("jobs").select("job_hash, source_url"),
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

    const source = new SerpAPISource(serpApiKey);
    let filteredJobs: JobResult[];
    try {
      filteredJobs = await source.search(scanConfig);
    } catch (serpErr) {
      const message =
        serpErr instanceof Error ? serpErr.message : "SerpAPI request failed.";
      return NextResponse.json({ error: message }, { status: 502 });
    }

    if (hasServiceRole && source.lastRunStats.queriesSucceeded > 0) {
      await ensureResumesBucket(supabase).catch(() => {});
      await supabase.storage
        .from(RESUMES_BUCKET)
        .upload(
          SERPAPI_COOLDOWN_PATH,
          Buffer.from(JSON.stringify({ lastRunAt: new Date().toISOString() }), "utf8"),
          { contentType: "application/json", upsert: true }
        )
        .catch(() => {});
    }

    const uniqueJobs = deduplicateJobs(filteredJobs, existingHashes, existingUrls);
    const batch = preRankJobs(uniqueJobs, scanConfig).slice(0, 15);

    const geminiApiKey = process.env.GEMINI_API_KEY;
    const matcher = geminiApiKey ? new JobMatcher(geminiApiKey) : null;
    const minDisplayMatchScore = Number(process.env.MIN_MATCH_SCORE || 65);

    const inserted: { id: string; title: string; company: string; match_score: number }[] = [];
    let autoDismissedCount = 0;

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
      const status = match.score >= minDisplayMatchScore ? "new" : "dismissed";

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

      if (!error && created) {
        if (status === "new") inserted.push(created);
        else autoDismissedCount += 1;
      }
    }

    return NextResponse.json({
      ok: true,
      queriesSucceeded: source.lastRunStats.queriesSucceeded,
      boardsDiscovered: source.lastRunStats.boardsDiscovered,
      matchedCount: filteredJobs.length,
      newUniqueCount: uniqueJobs.length,
      insertedCount: inserted.length,
      autoDismissedCount,
      jobs: inserted,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "SerpAPI scan failed.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
