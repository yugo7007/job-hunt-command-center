import type { JobSource, JobResult, ScanConfig } from "../types";

/**
 * Google Jobs search via free public API (Phase 1) or SerpAPI (Phase 2)
 */
export class GoogleJobsSource implements JobSource {
  name = "Google Jobs";

  async search(config: ScanConfig): Promise<JobResult[]> {
    const results: JobResult[] = [];

    for (const keyword of config.keywords) {
      for (const location of config.locations) {
        try {
          const query = `${keyword} ${location} job`;
          console.log(`[GoogleJobs] Ready to query: ${query}`);
        } catch (error) {
          console.error(`[GoogleJobs] Error searching "${keyword}" in "${location}":`, error);
        }
      }
    }

    return results;
  }
}
