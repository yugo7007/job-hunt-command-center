import { GoogleJobsSource } from "./sources/google-jobs";
import { RSSFeedSource } from "./sources/rss-feeds";
import { CompanyPageSource } from "./sources/company-pages";
import { SerpAPISource } from "./sources/serpapi";
import { deduplicateJobs } from "./deduplicator";
import type { JobResult, JobSource, ScanConfig } from "./types";

export class JobScanner {
  private sources: JobSource[] = [];

  constructor(serpApiKey?: string) {
    this.sources.push(new GoogleJobsSource());
    this.sources.push(new RSSFeedSource());
    this.sources.push(new CompanyPageSource());

    if (serpApiKey) {
      this.sources.push(new SerpAPISource(serpApiKey));
    }
  }

  async scan(config: ScanConfig, existingHashes: Set<string> = new Set()): Promise<JobResult[]> {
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
        console.log(`[OK] ${source.name}: found ${result.value.length} jobs`);
        allJobs.push(...result.value);
      } else {
        console.error(`[ERR] ${source.name}:`, result.reason);
      }
    }

    const uniqueJobs = deduplicateJobs(allJobs, existingHashes);
    console.log(`\nTotal: ${allJobs.length} found, ${uniqueJobs.length} new unique jobs\n`);

    return uniqueJobs;
  }
}
