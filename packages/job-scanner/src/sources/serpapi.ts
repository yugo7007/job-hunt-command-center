import type { JobSource, JobResult, ScanConfig } from "../types";

interface SerpApiJobItem {
  title: string;
  company_name: string;
  location: string;
  description?: string;
  share_link?: string;
  related_links?: { link?: string }[];
  detected_extensions?: {
    posted_at?: string;
    salary?: string;
  };
  [key: string]: unknown;
}

/**
 * SerpAPI integration for multi-board job search (Phase 2 paid upgrade)
 */
export class SerpAPISource implements JobSource {
  name = "SerpAPI";
  private apiKey: string;

  constructor(apiKey: string) {
    this.apiKey = apiKey;
  }

  async search(config: ScanConfig): Promise<JobResult[]> {
    if (!this.apiKey) {
      console.log("[SerpAPI] No API key configured, skipping");
      return [];
    }

    const results: JobResult[] = [];

    for (const keyword of config.keywords) {
      for (const location of config.locations) {
        try {
          const params = new URLSearchParams({
            engine: "google_jobs",
            q: keyword,
            location,
            api_key: this.apiKey,
          });

          const response = await fetch(`https://serpapi.com/search?${params}`);
          const data = (await response.json()) as { jobs_results?: SerpApiJobItem[] };

          if (data.jobs_results) {
            for (const job of data.jobs_results) {
              results.push({
                title: job.title,
                company: job.company_name,
                location: job.location,
                description: job.description || "",
                sourceUrl: job.share_link || job.related_links?.[0]?.link || "",
                sourceName: "SerpAPI/GoogleJobs",
                postedAt: job.detected_extensions?.posted_at,
                salary: job.detected_extensions?.salary,
                rawData: job,
              });
            }
          }
        } catch (error) {
          console.error(`[SerpAPI] Error searching "${keyword}" in "${location}":`, error);
        }
      }
    }

    return results;
  }
}
