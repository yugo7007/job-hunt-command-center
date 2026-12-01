import { GoogleJobsSource } from "./sources/google-jobs";
import { RSSFeedSource } from "./sources/rss-feeds";
import {
  CompanyPageSource,
  resolveBoardUrl,
  type CompanyConfig,
} from "./sources/company-pages";
import {
  LinkedInEmailAlertsSource,
  type LinkedInAlertsOptions,
} from "./sources/linkedin-alerts";
import { SerpAPISource } from "./sources/serpapi";
import { deduplicateJobs } from "./deduplicator";
import type { JobResult, JobSource, ScanConfig } from "./types";

export interface JobScannerOptions {
  serpApiKey?: string;
  targetCompanies?: CompanyConfig[];
  rssFeedUrls?: string[];
  gmail?: LinkedInAlertsOptions;
  /**
   * LinkedIn alert emails lack full job descriptions; disabled by default so alerts
   * are used for company discovery rather than thin job stubs.
   */
  includeLinkedInAlertStubs?: boolean;
}

export class JobScanner {
  private sources: JobSource[] = [];
  private serpApiSource: SerpAPISource | null = null;

  constructor(options: JobScannerOptions = {}) {
    this.sources.push(new CompanyPageSource(options.targetCompanies));
    this.sources.push(new GoogleJobsSource());
    this.sources.push(new RSSFeedSource(options.rssFeedUrls));

    if (options.gmail && options.includeLinkedInAlertStubs) {
      this.sources.push(new LinkedInEmailAlertsSource(options.gmail));
    }

    if (options.serpApiKey) {
      this.serpApiSource = new SerpAPISource(options.serpApiKey, {
        excludeBoardUrls: (options.targetCompanies || []).map((c) =>
          resolveBoardUrl(c.careerUrl)
        ),
      });
      this.sources.push(this.serpApiSource);
    }
  }

  getSerpApiSource(): SerpAPISource | null {
    return this.serpApiSource;
  }

  async scan(
    config: ScanConfig,
    existingHashes: Set<string> = new Set(),
    existingUrls: Set<string> = new Set()
  ): Promise<JobResult[]> {
    console.log(`\nStarting job scan at ${new Date().toISOString()}`);
    console.log(`Keywords: ${config.keywords.join(", ")}`);
    console.log(`Locations: ${config.locations.join(", ")}`);
    console.log(`Sources: ${this.sources.map((s) => s.name).join(", ")}\n`);

    const allJobs: JobResult[] = [];

    const results = await Promise.allSettled(
      this.sources.map((source) => source.search(config))
    );

    for (let i = 0; i < results.length; i++) {
      const result = results[i];
      const source = this.sources[i];

      if (result.status === "fulfilled") {
        console.log(`[OK] ${source.name}: found ${result.value.length} matching jobs`);
        allJobs.push(...result.value);
      } else {
        console.error(`[ERR] ${source.name}:`, result.reason);
      }
    }

    const uniqueJobs = deduplicateJobs(allJobs, existingHashes, existingUrls);
    console.log(`\nTotal: ${allJobs.length} found, ${uniqueJobs.length} new unique jobs\n`);

    return uniqueJobs;
  }
}
