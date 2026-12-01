import type { JobSource, JobResult, ScanConfig } from "../types";
import {
  isOverSeniorRole,
  isRelevantEngineeringRole,
  isStaffingAgency,
  matchesLocation,
  requiresTooMuchExperience,
  stripHtml,
} from "../utils";

export interface CompanyConfig {
  name: string;
  careerUrl: string;
}

const DEFAULT_TARGET_COMPANIES: CompanyConfig[] = [
  {
    name: "SolarEdge",
    careerUrl: "https://www.comeet.com/jobs/SolarEdge/71.00A",
  },
];

const KNOWN_BOARD_ALIASES: { match: RegExp; boardUrl: string }[] = [
  { match: /solaredge\.com/i, boardUrl: "https://www.comeet.com/jobs/SolarEdge/71.00A" },
  { match: /drivenets\.com/i, boardUrl: "https://www.comeet.com/jobs/drivenets/72.006" },
  { match: /uveye\.com/i, boardUrl: "https://www.comeet.com/jobs/uveye/92.00F" },
  { match: /mobileye\.com/i, boardUrl: "https://jobs.eu.lever.co/mobileye" },
  { match: /ceragon\.com/i, boardUrl: "https://www.comeet.com/jobs/ceragon/D3.003" },
  { match: /airoboticsdrones\.com/i, boardUrl: "https://www.comeet.com/jobs/airobotics/AA.005" },
  { match: /sentrycs\.com/i, boardUrl: "https://www.comeet.com/jobs/sentrycs/88.002" },
  { match: /menteebot\.com/i, boardUrl: "https://www.comeet.com/jobs/mentee_robotics/6A.002" },
  { match: /infinidat\.com/i, boardUrl: "https://www.comeet.com/jobs/infinidat/D6.003" },
  { match: /arberobotics\.com/i, boardUrl: "https://www.comeet.com/jobs/arbe/C6.001" },
  { match: /wiliot\.com/i, boardUrl: "https://www.comeet.com/jobs/wiliot/F6.003" },
  { match: /nextsilicon\.com/i, boardUrl: "https://www.comeet.com/jobs/nextsilicon/18.007" },
  { match: /trieye\.tech/i, boardUrl: "https://www.comeet.com/jobs/trieye/A6.00E" },
  { match: /imagry\.co/i, boardUrl: "https://www.comeet.com/jobs/imagry/B7.00F" },
  { match: /bluewhite\.co/i, boardUrl: "https://www.comeet.com/jobs/bluewhite/D5.00D" },
  { match: /percepto\.co/i, boardUrl: "https://www.comeet.com/jobs/percepto/44.000" },
  { match: /electreon\.com/i, boardUrl: "https://boards.greenhouse.io/electreon" },
];

async function fetchWithTimeout(
  url: string,
  init: RequestInit = {},
  timeoutMs = 8000
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

interface ComeetPosition {
  name: string;
  department?: string;
  company_name?: string;
  location?: { name?: string; city?: string; country?: string };
  url_comeet_hosted_page?: string;
  url_active_page?: string;
  employment_type?: string;
  experience_level?: string;
  time_updated?: string;
  workplace_type?: string;
  [key: string]: unknown;
}

interface GreenhouseResponse {
  jobs?: {
    id: number;
    title: string;
    absolute_url: string;
    location?: { name?: string };
    content?: string;
    updated_at?: string;
  }[];
}

interface LeverPosting {
  id: string;
  text: string;
  hostedUrl: string;
  descriptionPlain?: string;
  description?: string;
  openingPlain?: string;
  additionalPlain?: string;
  additional?: string;
  lists?: { text?: string; content?: string }[];
  createdAt?: number;
  categories?: { location?: string; team?: string };
}

function buildLeverDescription(p: LeverPosting): string {
  const parts: string[] = [];
  const intro = p.descriptionPlain || p.openingPlain || stripHtml(p.description || "");
  if (intro) parts.push(intro.trim());

  if (Array.isArray(p.lists)) {
    for (const section of p.lists) {
      const heading = (section.text || "").trim();
      const body = stripHtml(section.content || "");
      if (!heading && !body) continue;
      parts.push(`${heading ? `## ${heading}\n` : ""}${body}`.trim());
    }
  }

  const additional = p.additionalPlain || stripHtml(p.additional || "");
  if (additional) parts.push(additional.trim());

  return parts.join("\n\n").trim() || p.text;
}

interface AshbyResponse {
  jobs?: {
    id: string;
    title: string;
    location?: string;
    jobUrl?: string;
    descriptionPlain?: string;
    descriptionHtml?: string;
    publishedAt?: string;
  }[];
}

export function resolveBoardUrl(careerUrl: string): string {
  for (const alias of KNOWN_BOARD_ALIASES) {
    if (alias.match.test(careerUrl)) return alias.boardUrl;
  }
  return careerUrl;
}

/**
 * Fetches a generic company careers URL and looks for embedded Comeet / Lever / Greenhouse / Ashby board URLs.
 */
export async function discoverBoardUrlFromCareerPage(
  careerUrl: string
): Promise<string | null> {
  const aliased = resolveBoardUrl(careerUrl);
  if (aliased !== careerUrl) return aliased;

  try {
    const res = await fetchWithTimeout(careerUrl, {
      headers: { "User-Agent": "Mozilla/5.0 (compatible; JobHuntScanner/1.0)" },
      redirect: "follow",
    });
    if (!res.ok) return null;
    const html = await res.text();

    const patterns = [
      /https?:\/\/(?:www\.)?comeet\.com\/jobs\/[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+/i,
      /https?:\/\/jobs\.(?:eu\.)?lever\.co\/[A-Za-z0-9_.-]+/i,
      /https?:\/\/(?:job-)?boards(?:\.eu)?\.greenhouse\.io\/[A-Za-z0-9_.-]+/i,
      /https?:\/\/jobs\.ashbyhq\.com\/[A-Za-z0-9_.-]+/i,
    ];

    for (const re of patterns) {
      const m = html.match(re);
      if (m) return m[0];
    }
  } catch {
    // Ignore unreachable custom pages
  }

  return null;
}

function formatComeetLocation(loc?: ComeetPosition["location"]): string {
  if (!loc) return "";
  return [loc.city, loc.country, loc.name].filter(Boolean).join(", ");
}

function extractComeetDetailSections(html: string): string {
  const detailsIdx = html.indexOf('"details"');
  if (detailsIdx === -1) return "";

  const bracketStart = html.indexOf("[", detailsIdx);
  if (bracketStart === -1) return "";

  // Extract balanced JSON array for "details": [...]
  let depth = 0;
  let inString = false;
  let escaped = false;
  let bracketEnd = -1;

  for (let i = bracketStart; i < html.length && i < bracketStart + 30000; i++) {
    const ch = html[i];
    if (escaped) {
      escaped = false;
      continue;
    }
    if (ch === "\\" && inString) {
      escaped = true;
      continue;
    }
    if (ch === '"') {
      inString = !inString;
      continue;
    }
    if (!inString) {
      if (ch === "[") depth++;
      else if (ch === "]") {
        depth--;
        if (depth === 0) {
          bracketEnd = i + 1;
          break;
        }
      }
    }
  }

  if (bracketEnd === -1) return "";

  try {
    const sections = JSON.parse(html.slice(bracketStart, bracketEnd)) as {
      name?: string;
      value?: string;
    }[];
    return sections
      .map((s) => `${s.name ? `## ${s.name}\n` : ""}${stripHtml(s.value || "")}`)
      .filter((t) => t.trim().length > 0)
      .join("\n\n");
  } catch {
    return "";
  }
}

async function fetchComeetJobs(
  company: CompanyConfig,
  boardUrl: string,
  config: ScanConfig
): Promise<JobResult[]> {
  const res = await fetchWithTimeout(boardUrl, {
    headers: { "User-Agent": "Mozilla/5.0 (compatible; JobHuntScanner/1.0)" },
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} from Comeet board ${boardUrl}`);
  }

  const html = await res.text();
  const match = html.match(/COMPANY_POSITIONS_DATA\s*=\s*(\[[\s\S]*?\]);/);
  if (!match) {
    console.log(`[CompanyPages] No COMPANY_POSITIONS_DATA found on ${boardUrl}`);
    return [];
  }

  const positions = JSON.parse(match[1]) as ComeetPosition[];
  const seniority = config.seniority || "junior";
  const filtered = positions.filter((p) => {
    const locStr = formatComeetLocation(p.location);
    return (
      !isStaffingAgency(p.company_name || company.name) &&
      matchesLocation(locStr, config.locations) &&
      isRelevantEngineeringRole(p.name, config.keywords) &&
      !isOverSeniorRole(p.name, seniority)
    );
  });

  const results: JobResult[] = [];
  for (const pos of filtered) {
    const cityLabel = pos.location?.city || pos.location?.name || "Israel";
    let description = [
      `Role: ${pos.name}`,
      pos.department ? `Department: ${pos.department}` : "",
      pos.experience_level ? `Experience Level: ${pos.experience_level}` : "",
      pos.employment_type ? `Employment Type: ${pos.employment_type}` : "",
      pos.workplace_type ? `Workplace: ${pos.workplace_type}` : "",
    ]
      .filter(Boolean)
      .join("\n");

    if (pos.url_comeet_hosted_page) {
      try {
        const detailRes = await fetchWithTimeout(pos.url_comeet_hosted_page, {
          headers: { "User-Agent": "Mozilla/5.0 (compatible; JobHuntScanner/1.0)" },
        });
        if (detailRes.ok) {
          const detailHtml = await detailRes.text();
          const parsedDetails = extractComeetDetailSections(detailHtml);
          if (parsedDetails) {
            description = `${description}\n\n${parsedDetails}`;
          }
        }
      } catch (err) {
        console.warn(`[CompanyPages] Failed detail fetch for ${pos.name}:`, err);
      }
    }

    if (requiresTooMuchExperience(description, seniority)) continue;

    results.push({
      title: pos.name,
      company: pos.company_name || company.name,
      location: cityLabel,
      description,
      sourceUrl: pos.url_active_page || pos.url_comeet_hosted_page || boardUrl,
      sourceName: `${company.name} (Comeet)`,
      postedAt: pos.time_updated,
      rawData: pos,
    });
  }

  return results;
}

async function fetchGreenhouseJobs(
  company: CompanyConfig,
  slug: string,
  config: ScanConfig,
  isEu = false
): Promise<JobResult[]> {
  const apiHost = isEu ? "boards-api.eu.greenhouse.io" : "boards-api.greenhouse.io";
  const res = await fetchWithTimeout(`https://${apiHost}/v1/boards/${slug}/jobs?content=true`);
  if (!res.ok) throw new Error(`HTTP ${res.status} from Greenhouse (${slug})`);

  const seniority = config.seniority || "junior";
  const data = (await res.json()) as GreenhouseResponse;
  return (data.jobs || [])
    .map((j) => ({
      raw: j,
      description: stripHtml(j.content || j.title),
    }))
    .filter(
      ({ raw: j, description }) =>
        !isStaffingAgency(company.name, description) &&
        matchesLocation(j.location?.name || "", config.locations) &&
        isRelevantEngineeringRole(j.title, config.keywords) &&
        !isOverSeniorRole(j.title, seniority) &&
        !requiresTooMuchExperience(description, seniority)
    )
    .map(({ raw: j, description }) => ({
      title: j.title,
      company: company.name,
      location: j.location?.name || "Israel",
      description,
      sourceUrl: j.absolute_url,
      sourceName: `${company.name} (Greenhouse)`,
      postedAt: j.updated_at,
      rawData: j,
    }));
}

async function fetchLeverJobs(
  company: CompanyConfig,
  slug: string,
  config: ScanConfig,
  isEu = false
): Promise<JobResult[]> {
  const apiHost = isEu ? "api.eu.lever.co" : "api.lever.co";
  const res = await fetchWithTimeout(`https://${apiHost}/v0/postings/${slug}?mode=json`);
  if (!res.ok) throw new Error(`HTTP ${res.status} from Lever (${slug})`);

  const seniority = config.seniority || "junior";
  const postings = (await res.json()) as LeverPosting[];
  return postings
    .map((p) => ({
      raw: p,
      description: buildLeverDescription(p),
    }))
    .filter(
      ({ raw: p, description }) =>
        !isStaffingAgency(company.name, description) &&
        matchesLocation(p.categories?.location || "", config.locations) &&
        isRelevantEngineeringRole(p.text, config.keywords) &&
        !isOverSeniorRole(p.text, seniority) &&
        !requiresTooMuchExperience(description, seniority)
    )
    .map(({ raw: p, description }) => ({
      title: p.text,
      company: company.name,
      location: p.categories?.location || "Israel",
      description,
      sourceUrl: p.hostedUrl,
      sourceName: `${company.name} (Lever)`,
      postedAt: p.createdAt ? new Date(p.createdAt).toISOString() : undefined,
      rawData: p as unknown as Record<string, unknown>,
    }));
}

async function fetchAshbyJobs(
  company: CompanyConfig,
  slug: string,
  config: ScanConfig
): Promise<JobResult[]> {
  const res = await fetchWithTimeout(`https://api.ashbyhq.com/posting-api/job-board/${slug}`);
  if (!res.ok) throw new Error(`HTTP ${res.status} from Ashby (${slug})`);

  const seniority = config.seniority || "junior";
  const data = (await res.json()) as AshbyResponse;
  return (data.jobs || [])
    .map((j) => ({
      raw: j,
      description: j.descriptionPlain || stripHtml(j.descriptionHtml || j.title),
    }))
    .filter(
      ({ raw: j, description }) =>
        !isStaffingAgency(company.name, description) &&
        matchesLocation(j.location || "", config.locations) &&
        isRelevantEngineeringRole(j.title, config.keywords) &&
        !isOverSeniorRole(j.title, seniority) &&
        !requiresTooMuchExperience(description, seniority)
    )
    .map(({ raw: j, description }) => ({
      title: j.title,
      company: company.name,
      location: j.location || "Israel",
      description,
      sourceUrl: j.jobUrl || company.careerUrl,
      sourceName: `${company.name} (Ashby)`,
      postedAt: j.publishedAt,
      rawData: j as unknown as Record<string, unknown>,
    }));
}

export async function fetchJobsFromBoardUrl(
  company: CompanyConfig,
  boardUrl: string,
  config: ScanConfig
): Promise<JobResult[] | null> {
  if (/comeet\.com\/jobs\//i.test(boardUrl)) {
    return fetchComeetJobs(company, boardUrl, config);
  }

  const ghMatch = boardUrl.match(/(?:job-)?boards(\.eu)?\.greenhouse\.io\/([^/?#]+)/i);
  if (ghMatch) {
    return fetchGreenhouseJobs(company, ghMatch[2], config, Boolean(ghMatch[1]));
  }

  const leverMatch = boardUrl.match(/jobs(\.eu)?\.lever\.co\/([^/?#]+)/i);
  if (leverMatch) {
    return fetchLeverJobs(company, leverMatch[2], config, Boolean(leverMatch[1]));
  }

  const ashbyMatch = boardUrl.match(/jobs\.ashbyhq\.com\/([^/?#]+)/i);
  if (ashbyMatch) {
    return fetchAshbyJobs(company, ashbyMatch[1], config);
  }

  return null;
}

/**
 * Direct watcher for configured target company career pages (Comeet, Greenhouse US/EU, Lever US/EU, Ashby)
 */
export class CompanyPageSource implements JobSource {
  name = "Company Pages";
  private companies: CompanyConfig[];

  constructor(companies: CompanyConfig[] = DEFAULT_TARGET_COMPANIES) {
    this.companies = companies.length > 0 ? companies : DEFAULT_TARGET_COMPANIES;
  }

  async search(config: ScanConfig): Promise<JobResult[]> {
    const results: JobResult[] = [];

    for (const company of this.companies) {
      if (!company.careerUrl || isStaffingAgency(company.name)) continue;
      const resolvedUrl = resolveBoardUrl(company.careerUrl);

      try {
        const directJobs = await fetchJobsFromBoardUrl(company, resolvedUrl, config);
        if (directJobs) {
          console.log(
            `[CompanyPages] ${company.name} (${resolvedUrl}) -> ${directJobs.length} matching job(s)`
          );
          results.push(...directJobs);
          continue;
        }

        const discoveredUrl = await discoverBoardUrlFromCareerPage(resolvedUrl);
        if (discoveredUrl) {
          const discoveredJobs = await fetchJobsFromBoardUrl(company, discoveredUrl, config);
          if (discoveredJobs) {
            console.log(
              `[CompanyPages] ${company.name} (discovered ${discoveredUrl}) -> ${discoveredJobs.length} matching job(s)`
            );
            results.push(...discoveredJobs);
            continue;
          }
        }

        console.log(
          `[CompanyPages] Unsupported custom URL format for ${company.name}; add its Comeet/Greenhouse/Lever/Ashby board URL in Settings.`
        );
      } catch (error) {
        console.error(`[CompanyPages] Error checking ${company.name}:`, error);
      }
    }

    return results;
  }
}
