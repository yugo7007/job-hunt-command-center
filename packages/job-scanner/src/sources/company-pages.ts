import type { JobSource, JobResult, ScanConfig } from "../types";
import { isRelevantEngineeringRole, matchesLocation, stripHtml } from "../utils";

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
  {
    match: /solaredge\.com/i,
    boardUrl: "https://www.comeet.com/jobs/SolarEdge/71.00A",
  },
];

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
  createdAt?: number;
  categories?: { location?: string; team?: string };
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

function resolveBoardUrl(careerUrl: string): string {
  for (const alias of KNOWN_BOARD_ALIASES) {
    if (alias.match.test(careerUrl)) return alias.boardUrl;
  }
  return careerUrl;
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
  const res = await fetch(boardUrl, {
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
  const filtered = positions.filter((p) => {
    const locStr = formatComeetLocation(p.location);
    return (
      matchesLocation(locStr, config.locations) &&
      isRelevantEngineeringRole(p.name, config.keywords)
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
        const detailRes = await fetch(pos.url_comeet_hosted_page, {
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
  config: ScanConfig
): Promise<JobResult[]> {
  const res = await fetch(`https://boards-api.greenhouse.io/v1/boards/${slug}/jobs?content=true`);
  if (!res.ok) throw new Error(`HTTP ${res.status} from Greenhouse (${slug})`);

  const data = (await res.json()) as GreenhouseResponse;
  return (data.jobs || [])
    .filter(
      (j) =>
        matchesLocation(j.location?.name || "", config.locations) &&
        isRelevantEngineeringRole(j.title, config.keywords)
    )
    .map((j) => ({
      title: j.title,
      company: company.name,
      location: j.location?.name || "Israel",
      description: stripHtml(j.content || j.title),
      sourceUrl: j.absolute_url,
      sourceName: `${company.name} (Greenhouse)`,
      postedAt: j.updated_at,
      rawData: j,
    }));
}

async function fetchLeverJobs(
  company: CompanyConfig,
  slug: string,
  config: ScanConfig
): Promise<JobResult[]> {
  const res = await fetch(`https://api.lever.co/v0/postings/${slug}?mode=json`);
  if (!res.ok) throw new Error(`HTTP ${res.status} from Lever (${slug})`);

  const postings = (await res.json()) as LeverPosting[];
  return postings
    .filter(
      (p) =>
        matchesLocation(p.categories?.location || "", config.locations) &&
        isRelevantEngineeringRole(p.text, config.keywords)
    )
    .map((p) => ({
      title: p.text,
      company: company.name,
      location: p.categories?.location || "Israel",
      description: p.descriptionPlain || stripHtml(p.description || p.text),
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
  const res = await fetch(`https://api.ashbyhq.com/posting-api/job-board/${slug}`);
  if (!res.ok) throw new Error(`HTTP ${res.status} from Ashby (${slug})`);

  const data = (await res.json()) as AshbyResponse;
  return (data.jobs || [])
    .filter(
      (j) =>
        matchesLocation(j.location || "", config.locations) &&
        isRelevantEngineeringRole(j.title, config.keywords)
    )
    .map((j) => ({
      title: j.title,
      company: company.name,
      location: j.location || "Israel",
      description: j.descriptionPlain || stripHtml(j.descriptionHtml || j.title),
      sourceUrl: j.jobUrl || company.careerUrl,
      sourceName: `${company.name} (Ashby)`,
      postedAt: j.publishedAt,
      rawData: j as unknown as Record<string, unknown>,
    }));
}

/**
 * Direct watcher for configured target company career pages (Comeet, Greenhouse, Lever, Ashby)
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
      if (!company.careerUrl) continue;
      const resolvedUrl = resolveBoardUrl(company.careerUrl);

      try {
        console.log(`[CompanyPages] Checking ${company.name} (${resolvedUrl})`);

        if (/comeet\.com\/jobs\//i.test(resolvedUrl)) {
          results.push(...(await fetchComeetJobs(company, resolvedUrl, config)));
          continue;
        }

        const ghMatch = resolvedUrl.match(/greenhouse\.io\/([^/?#]+)/i);
        if (ghMatch) {
          results.push(...(await fetchGreenhouseJobs(company, ghMatch[1], config)));
          continue;
        }

        const leverMatch = resolvedUrl.match(/jobs\.lever\.co\/([^/?#]+)/i);
        if (leverMatch) {
          results.push(...(await fetchLeverJobs(company, leverMatch[1], config)));
          continue;
        }

        const ashbyMatch = resolvedUrl.match(/jobs\.ashbyhq\.com\/([^/?#]+)/i);
        if (ashbyMatch) {
          results.push(...(await fetchAshbyJobs(company, ashbyMatch[1], config)));
          continue;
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
