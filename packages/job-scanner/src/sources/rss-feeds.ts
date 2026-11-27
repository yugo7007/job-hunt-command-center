import type { JobSource, JobResult, ScanConfig } from "../types";

/**
 * RSS feed aggregator for Israeli job boards
 */
export class RSSFeedSource implements JobSource {
  name = "RSS Feeds";

  private feeds = [
    "https://www.alljobs.co.il/SearchResultsGuest.aspx?page=1&type=rss",
    "https://www.drushim.co.il/rss/",
  ];

  async search(_config: ScanConfig): Promise<JobResult[]> {
    const results: JobResult[] = [];

    for (const feedUrl of this.feeds) {
      try {
        console.log(`[RSS] Feed registered: ${feedUrl}`);
      } catch (error) {
        console.error(`[RSS] Error fetching ${feedUrl}:`, error);
      }
    }

    return results;
  }
}
