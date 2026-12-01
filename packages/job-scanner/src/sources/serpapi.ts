import type { JobSource, JobResult, ScanConfig } from "../types";
import {
  isOverSeniorRole,
  isRelevantEngineeringRole,
  isStaffingAgency,
  matchesLocation,
  requiresTooMuchExperience,
} from "../utils";

export interface SerpAPIOptions {
  queries?: string[];
  maxQueries?: number;
}

interface SerpApiJobHighlight {
  title?: string;
  items?: string[];
}

interface SerpApiApplyOption {
  title?: string;
  link?: string;
}

interface SerpApiJobItem {
  title: string;
  company_name: string;
  location: string;
  description?: string;
  share_link?: string;
  related_links?: { link?: string }[];
  apply_options?: SerpApiApplyOption[];
  job_highlights?: SerpApiJobHighlight[];
  detected_extensions?: {
    posted_at?: string;
    salary?: string;
  };
  [key: string]: unknown;
}

const DEFAULT_SERPAPI_QUERIES = [
  '("Hardware Engineer" OR "Board Design" OR "PCB Design" OR "RF Engineer") Israel',
  '("System Engineer" OR "Embedded Systems" OR "Embedded Engineer" OR "Validation Engineer") Israel',
];

function buildSerpApiDescription(job: SerpApiJobItem): string {
  const sections: string[] = [];
  if (job.description?.trim()) {
    sections.push(job.description.trim());
  }
  if (Array.isArray(job.job_highlights)) {
    for (const h of job.job_highlights) {
      if (!Array.isArray(h.items) || h.items.length === 0) continue;
      const heading = h.title ? `## ${h.title}\n` : "";
      sections.push(`${heading}${h.items.map((item) => `• ${item}`).join("\n")}`);
    }
  }
  return sections.join("\n\n").trim() || job.title;
}

/**
 * SerpAPI (Google Jobs) integration tuned for the SerpAPI free plan:
 * - Runs at most 2 broad "Israel" queries once/day (~60 credits/month)
 * - Applies all local agency, chip-design, non-B.Sc., senior, 4+ yr, and Central Israel filters locally
 */
export class SerpAPISource implements JobSource {
  name = "SerpAPI";
  private apiKey: string;
  private queries: string[];

  constructor(apiKey: string, options: SerpAPIOptions = {}) {
    this.apiKey = apiKey;

    const envQueries = (process.env.SERPAPI_QUERIES || "")
      .split("|")
      .map((q) => q.trim())
      .filter(Boolean);

    const rawQueries =
      options.queries && options.queries.length > 0
        ? options.queries
        : envQueries.length > 0
          ? envQueries
          : DEFAULT_SERPAPI_QUERIES;

    const requestedMax = options.maxQueries ?? Number(process.env.SERPAPI_MAX_QUERIES || 2);
    const maxQueries = Math.max(1, Math.min(4, Number.isFinite(requestedMax) ? requestedMax : 2));
    this.queries = rawQueries.slice(0, maxQueries);
  }

  async search(config: ScanConfig): Promise<JobResult[]> {
    if (!this.apiKey) {
      console.log("[SerpAPI] No API key configured, skipping");
      return [];
    }

    const seniority = config.seniority || "junior";
    const results: JobResult[] = [];
    const seenUrls = new Set<string>();

    for (const query of this.queries) {
      try {
        const params = new URLSearchParams({
          engine: "google_jobs",
          q: query,
          location: "Israel",
          gl: "il",
          hl: "en",
          chips: "date_posted:3days",
          api_key: this.apiKey,
        });

        const response = await fetch(`https://serpapi.com/search?${params}`);
        if (!response.ok) {
          console.error(`[SerpAPI] HTTP ${response.status} for query "${query}"`);
          continue;
        }

        const data = (await response.json()) as {
          jobs_results?: SerpApiJobItem[];
          error?: string;
        };

        if (data.error) {
          console.error(`[SerpAPI] API error for query "${query}": ${data.error}`);
          continue;
        }

        const rawList = data.jobs_results || [];
        let kept = 0;
        let droppedAgency = 0;
        let droppedLoc = 0;
        let droppedRole = 0;
        let droppedSeniority = 0;
        let droppedExp = 0;

        for (const job of rawList) {
          const description = buildSerpApiDescription(job);

          if (isStaffingAgency(job.company_name || "", description)) {
            droppedAgency++;
            continue;
          }
          if (!matchesLocation(job.location || "", config.locations)) {
            droppedLoc++;
            continue;
          }
          if (!isRelevantEngineeringRole(job.title || "", config.keywords)) {
            droppedRole++;
            continue;
          }
          if (isOverSeniorRole(job.title || "", seniority)) {
            droppedSeniority++;
            continue;
          }
          if (requiresTooMuchExperience(description, seniority)) {
            droppedExp++;
            continue;
          }

          const sourceUrl =
            job.apply_options?.find((opt) => opt.link)?.link ||
            job.share_link ||
            job.related_links?.[0]?.link ||
            "";

          const urlKey = sourceUrl.trim().toLowerCase();
          if (urlKey && seenUrls.has(urlKey)) continue;
          if (urlKey) seenUrls.add(urlKey);

          kept++;
          results.push({
            title: job.title,
            company: job.company_name,
            location: job.location,
            description,
            sourceUrl,
            sourceName: "SerpAPI/GoogleJobs",
            postedAt: job.detected_extensions?.posted_at,
            salary: job.detected_extensions?.salary,
            rawData: job,
          });
        }

        console.log(
          `[SerpAPI] "${query}" -> raw=${rawList.length}, kept=${kept} (dropped: agency=${droppedAgency}, nonCentral=${droppedLoc}, nonTarget/chip=${droppedRole}, senior=${droppedSeniority}, 4+yr=${droppedExp})`
        );
      } catch (error) {
        console.error(`[SerpAPI] Error searching "${query}":`, error);
      }
    }

    return results;
  }
}
