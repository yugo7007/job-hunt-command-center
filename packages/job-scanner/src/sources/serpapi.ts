import type { JobSource, JobResult, ScanConfig } from "../types";
import { isStaffingAgency } from "../utils";
import {
  fetchJobsFromBoardUrl,
  resolveBoardUrl,
  type CompanyConfig,
} from "./company-pages";

export interface SerpAPIQuerySpec {
  q: string;
  tbs?: string;
}

export interface SerpAPIOptions {
  queries?: (string | SerpAPIQuerySpec)[];
  maxQueries?: number;
  excludeBoardUrls?: string[];
}

export interface SerpAPIRunStats {
  queriesAttempted: number;
  queriesSucceeded: number;
  boardsDiscovered: string[];
  jobsMatched: number;
  errors: string[];
}

interface SerpApiOrganicResult {
  title?: string;
  link?: string;
  snippet?: string;
}

interface SerpApiSearchResponse {
  organic_results?: SerpApiOrganicResult[];
  error?: string;
}

const DEFAULT_SERPAPI_QUERY_PAIRS: SerpAPIQuerySpec[][] = [
  [
    {
      q: 'site:comeet.com/jobs ("Hardware Engineer" OR "Board Design" OR "RF Engineer" OR "System Engineer" OR "Embedded") Israel',
    },
    {
      q: '(site:boards.greenhouse.io OR site:job-boards.greenhouse.io OR site:jobs.lever.co OR site:jobs.eu.lever.co OR site:jobs.ashbyhq.com) ("Hardware Engineer" OR "RF Engineer" OR "System Engineer" OR "Embedded") Israel -inurl:mobileye',
    },
  ],
  [
    {
      q: 'site:comeet.com/jobs ("Hardware Engineer" OR "Board Design" OR "RF Engineer" OR "System Engineer" OR "Embedded") Israel',
      tbs: "qdr:m",
    },
    {
      q: 'site:comeet.com/jobs ("PCB" OR "Firmware" OR "Power Electronics" OR "Integration Engineer" OR "Validation Engineer") Israel',
    },
  ],
];

const MAX_BOARDS_PER_SCAN = 14;
const BOARD_FETCH_CONCURRENCY = 4;

function normalizeBoardUrl(rawUrl: string): { boardUrl: string; slug: string } | null {
  const cleaned = resolveBoardUrl(rawUrl.trim());

  const comeetMatch = cleaned.match(/https?:\/\/(?:www\.)?comeet\.com\/jobs\/([^/?#]+)\/([^/?#]+)/i);
  if (comeetMatch) {
    return {
      boardUrl: `https://www.comeet.com/jobs/${comeetMatch[1]}/${comeetMatch[2]}`,
      slug: comeetMatch[1],
    };
  }

  const ghMatch = cleaned.match(/https?:\/\/(?:job-)?boards(\.eu)?\.greenhouse\.io\/([^/?#]+)/i);
  if (ghMatch) {
    const eu = ghMatch[1] ? ".eu" : "";
    return {
      boardUrl: `https://boards${eu}.greenhouse.io/${ghMatch[2]}`,
      slug: ghMatch[2],
    };
  }

  const leverMatch = cleaned.match(/https?:\/\/jobs(\.eu)?\.lever\.co\/([^/?#]+)/i);
  if (leverMatch) {
    const eu = leverMatch[1] ? ".eu" : "";
    return {
      boardUrl: `https://jobs${eu}.lever.co/${leverMatch[2]}`,
      slug: leverMatch[2],
    };
  }

  const ashbyMatch = cleaned.match(/https?:\/\/jobs\.ashbyhq\.com\/([^/?#]+)/i);
  if (ashbyMatch) {
    return {
      boardUrl: `https://jobs.ashbyhq.com/${ashbyMatch[1]}`,
      slug: ashbyMatch[1],
    };
  }

  return null;
}

function formatSlugName(slug: string): string {
  return slug
    .replace(/[-_]+/g, " ")
    .trim()
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

function extractCompanyName(title: string | undefined, slug: string): string {
  if (title) {
    const trimmed = title.trim();
    const jobsAtMatch = trimmed.match(/^Jobs\s+at\s+(.+?)(?:\s*[-–|]\s*Comeet.*|\s*$)/i);
    if (jobsAtMatch?.[1]) {
      return jobsAtMatch[1].trim();
    }

    const atMatch = trimmed.match(
      /\b(?:at|@)\s+([^-–|]+?)(?:\s*[-–|]\s*(?:Comeet|Greenhouse|Lever|Ashby).*|\s*$)/i
    );
    if (atMatch?.[1]) {
      const candidate = atMatch[1].trim();
      if (candidate && !/^(careers?|jobs?|open positions?)$/i.test(candidate)) {
        return candidate;
      }
    }
  }

  return formatSlugName(slug);
}

function normalizeQuerySpec(input: string | SerpAPIQuerySpec): SerpAPIQuerySpec {
  if (typeof input === "string") {
    return { q: input.trim() };
  }
  return {
    q: input.q.trim(),
    tbs: input.tbs?.trim() || undefined,
  };
}

/**
 * SerpAPI Google Search (gl=il) + Live ATS Board Scraper:
 * - Note: Google Jobs (engine=google_jobs) does not support gl=il / Israel on SerpAPI.
 * - Instead, uses 2 daily-rotated Google Search (engine=google, gl=il) queries against
 *   Israeli ATS domains (Comeet, Greenhouse, Lever, Ashby) (~60 credits/month)
 * - Fetches full job descriptions from each discovered ATS board using the shared ATS parsers
 *   (applying agency, chip-design, non-B.Sc., senior, 4+ yr, and Central Israel filters locally)
 */
export class SerpAPISource implements JobSource {
  name = "SerpAPI";
  private apiKey: string;
  private queries: SerpAPIQuerySpec[];
  private excludedBoards: Set<string>;

  public lastRunStats: SerpAPIRunStats = {
    queriesAttempted: 0,
    queriesSucceeded: 0,
    boardsDiscovered: [],
    jobsMatched: 0,
    errors: [],
  };

  constructor(apiKey: string, options: SerpAPIOptions = {}) {
    this.apiKey = apiKey;

    const envQueries = (process.env.SERPAPI_QUERIES || "")
      .split("|")
      .map((q) => q.trim())
      .filter(Boolean);

    const pairIndex = Math.floor(Date.now() / (24 * 60 * 60 * 1000)) % DEFAULT_SERPAPI_QUERY_PAIRS.length;
    const rawQueries: (string | SerpAPIQuerySpec)[] =
      options.queries && options.queries.length > 0
        ? options.queries
        : envQueries.length > 0
          ? envQueries
          : DEFAULT_SERPAPI_QUERY_PAIRS[pairIndex];

    const requestedMax = options.maxQueries ?? Number(process.env.SERPAPI_MAX_QUERIES || 2);
    const maxQueries = Math.max(1, Math.min(4, Number.isFinite(requestedMax) ? requestedMax : 2));
    this.queries = rawQueries.map(normalizeQuerySpec).filter((q) => q.q).slice(0, maxQueries);

    this.excludedBoards = new Set<string>();
    for (const url of options.excludeBoardUrls || []) {
      const normalized = normalizeBoardUrl(url);
      if (normalized) {
        this.excludedBoards.add(normalized.boardUrl.toLowerCase());
      } else if (url.trim()) {
        this.excludedBoards.add(resolveBoardUrl(url).trim().toLowerCase().replace(/\/+$/, ""));
      }
    }
  }

  private async runSingleQuery(spec: SerpAPIQuerySpec): Promise<{
    ok: boolean;
    organic: SerpApiOrganicResult[];
    error?: string;
  }> {
    const params = new URLSearchParams({
      engine: "google",
      q: spec.q,
      gl: "il",
      hl: "en",
      api_key: this.apiKey,
    });
    if (spec.tbs) {
      params.set("tbs", spec.tbs);
    }

    try {
      const response = await fetch(`https://serpapi.com/search.json?${params}`);
      const rawText = await response.text();
      let data: SerpApiSearchResponse = {};
      try {
        data = JSON.parse(rawText) as SerpApiSearchResponse;
      } catch {
        // Non-JSON error body handled below
      }

      if (!response.ok) {
        return {
          ok: false,
          organic: [],
          error: `HTTP ${response.status}: ${data.error || response.statusText || "Request failed"}`,
        };
      }

      if (data.error) {
        if (/hasn't returned any results/i.test(data.error)) {
          return { ok: true, organic: [] };
        }
        return { ok: false, organic: [], error: data.error };
      }

      return { ok: true, organic: data.organic_results || [] };
    } catch (err) {
      return {
        ok: false,
        organic: [],
        error: err instanceof Error ? err.message : "Network error",
      };
    }
  }

  async search(config: ScanConfig): Promise<JobResult[]> {
    this.lastRunStats = {
      queriesAttempted: 0,
      queriesSucceeded: 0,
      boardsDiscovered: [],
      jobsMatched: 0,
      errors: [],
    };

    if (!this.apiKey) {
      console.log("[SerpAPI] No API key configured, skipping");
      return [];
    }

    this.lastRunStats.queriesAttempted = this.queries.length;

    const queryResponses = await Promise.all(
      this.queries.map((spec) => this.runSingleQuery(spec))
    );

    const discoveredMap = new Map<string, CompanyConfig>();
    for (const res of queryResponses) {
      if (!res.ok) {
        if (res.error) this.lastRunStats.errors.push(res.error);
        continue;
      }

      this.lastRunStats.queriesSucceeded++;
      for (const item of res.organic) {
        if (!item.link) continue;
        const normalized = normalizeBoardUrl(item.link);
        if (!normalized) continue;

        const key = normalized.boardUrl.toLowerCase();
        if (this.excludedBoards.has(key) || discoveredMap.has(key)) continue;

        const companyName = extractCompanyName(item.title, normalized.slug);
        if (isStaffingAgency(companyName)) continue;

        discoveredMap.set(key, {
          name: companyName,
          careerUrl: normalized.boardUrl,
        });
      }
    }

    if (this.lastRunStats.queriesSucceeded === 0 && this.lastRunStats.errors.length > 0) {
      throw new Error(`SerpAPI request failed: ${this.lastRunStats.errors.join("; ")}`);
    }

    const boards = Array.from(discoveredMap.values()).slice(0, MAX_BOARDS_PER_SCAN);
    this.lastRunStats.boardsDiscovered = boards.map((b) => `${b.name} (${b.careerUrl})`);

    const results: JobResult[] = [];
    const seenUrls = new Set<string>();

    for (let i = 0; i < boards.length; i += BOARD_FETCH_CONCURRENCY) {
      const chunk = boards.slice(i, i + BOARD_FETCH_CONCURRENCY);
      const settled = await Promise.allSettled(
        chunk.map((company) => fetchJobsFromBoardUrl(company, company.careerUrl, config))
      );

      for (let idx = 0; idx < settled.length; idx++) {
        const outcome = settled[idx];
        const company = chunk[idx];
        if (outcome.status === "rejected") {
          console.warn(`[SerpAPI] Board scan failed for ${company.name}:`, outcome.reason);
          continue;
        }
        const jobs = outcome.value || [];
        for (const job of jobs) {
          const urlKey = (job.sourceUrl || "").trim().toLowerCase();
          if (urlKey && seenUrls.has(urlKey)) continue;
          if (urlKey) seenUrls.add(urlKey);

          results.push({
            ...job,
            sourceName: `SerpAPI (${job.sourceName})`,
          });
        }
      }
    }

    this.lastRunStats.jobsMatched = results.length;
    console.log(
      `[SerpAPI] queries=${this.lastRunStats.queriesSucceeded}/${this.lastRunStats.queriesAttempted}, discoveredBoards=${boards.length}, matchedJobs=${results.length}${this.lastRunStats.errors.length ? `, errors=${this.lastRunStats.errors.join("; ")}` : ""}`
    );

    return results;
  }
}
