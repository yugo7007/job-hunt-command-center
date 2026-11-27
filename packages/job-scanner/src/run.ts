import fs from "fs";
import path from "path";
import { createClient } from "@supabase/supabase-js";
import { JobMatcher, type MatchResult } from "ai-engine";
import { JobScanner } from "./scanner";
import { generateJobHash } from "./deduplicator";
import type { JobResult, ScanConfig } from "./types";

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
    break;
  }
}

function loadCandidateProfile(): Record<string, unknown> {
  const resumeCandidates = [
    path.resolve(process.cwd(), "data/base-resume.json"),
    path.resolve(process.cwd(), "../../data/base-resume.json"),
  ];

  for (const p of resumeCandidates) {
    if (fs.existsSync(p)) {
      console.log(`Loaded candidate profile from ${path.basename(p)}`);
      return JSON.parse(fs.readFileSync(p, "utf8")) as Record<string, unknown>;
    }
  }

  if (process.env.BASE_RESUME_JSON) {
    console.log("Loaded candidate profile from BASE_RESUME_JSON secret");
    return JSON.parse(process.env.BASE_RESUME_JSON) as Record<string, unknown>;
  }

  console.log("Using built-in anonymized engineering profile for scoring");
  return FALLBACK_CANDIDATE_PROFILE;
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
  const maxJobsPerRun = Number(process.env.MAX_JOBS_PER_RUN || 15);

  const supabase =
    supabaseUrl && serviceRoleKey ? createClient(supabaseUrl, serviceRoleKey) : null;

  let scanConfig: ScanConfig = DEFAULT_CONFIG;
  let targetCompanies: { name: string; careerUrl: string }[] | undefined;
  const existingHashes = new Set<string>();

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
      supabase.from("jobs").select("job_hash"),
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
    }
    console.log(`Loaded ${existingHashes.size} existing job hash(es) from Supabase`);
  } else {
    console.log("Supabase credentials not set; running scanner in dry-run mode.");
  }

  const scanner = new JobScanner({ serpApiKey, targetCompanies });
  const newJobs = await scanner.scan(scanConfig, existingHashes);

  if (newJobs.length === 0) {
    console.log("No new jobs to score or insert.");
    return;
  }

  const jobsToProcess = newJobs.slice(0, maxJobsPerRun);
  if (newJobs.length > maxJobsPerRun) {
    console.log(
      `Capping this run at ${maxJobsPerRun} jobs (${newJobs.length - maxJobsPerRun} deferred to next hourly run).`
    );
  }

  const profile = loadCandidateProfile();
  const matcher = geminiApiKey ? new JobMatcher(geminiApiKey) : null;

  const savedSummary: { score: number; title: string; company: string; source: string }[] = [];

  for (const job of jobsToProcess) {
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

    if (supabase) {
      const { error } = await supabase.from("jobs").insert({
        title: job.title,
        company: job.company,
        location: job.location,
        description: job.description,
        source_url: job.sourceUrl,
        source_name: job.sourceName,
        match_score: match.score,
        status: "new",
        job_hash: jobHash,
        raw_data: {
          ...job.rawData,
          ai_match: match,
        },
        found_at: new Date().toISOString(),
      });

      if (error) {
        console.error(`[DB] Insert error for "${job.title}":`, error.message);
        continue;
      }
    }

    savedSummary.push({
      score: match.score,
      title: job.title,
      company: job.company,
      source: job.sourceName,
    });
  }

  savedSummary.sort((a, b) => b.score - a.score);
  console.log(`\nSaved ${savedSummary.length} new job(s)${supabase ? " to Supabase" : " (dry-run)"}:`);
  for (const item of savedSummary) {
    console.log(`  [${item.score}%] ${item.title} @ ${item.company} (${item.source})`);
  }
}

main().catch((err) => {
  console.error("Scanner failed:", err);
  process.exit(1);
});
