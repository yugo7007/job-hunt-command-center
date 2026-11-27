import type { JobSource, JobResult, ScanConfig } from "../types";
import { isRelevantEngineeringRole, stripHtml } from "../utils";

function extractTag(block: string, tag: string): string {
  const match = block.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`, "i"));
  if (!match) return "";
  return match[1].replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1").trim();
}

function extractLink(block: string): string {
  const rssLink = extractTag(block, "link");
  if (rssLink) return rssLink;
  const atomMatch = block.match(/<link[^>]*href=["']([^"']+)["']/i);
  return atomMatch ? atomMatch[1] : "";
}

/**
 * Custom RSS/Atom job feed aggregator (e.g. Google Alerts RSS feeds via RSS_FEED_URLS)
 */
export class RSSFeedSource implements JobSource {
  name = "RSS Feeds";
  private feeds: string[];

  constructor(feedUrls?: string[]) {
    const envFeeds = (process.env.RSS_FEED_URLS || "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    this.feeds = feedUrls && feedUrls.length > 0 ? feedUrls : envFeeds;
  }

  async search(config: ScanConfig): Promise<JobResult[]> {
    if (this.feeds.length === 0) {
      console.log("[RSS] No custom RSS_FEED_URLS configured; skipping");
      return [];
    }

    const results: JobResult[] = [];

    for (const feedUrl of this.feeds) {
      try {
        console.log(`[RSS] Fetching: ${feedUrl}`);
        const res = await fetch(feedUrl, {
          headers: { "User-Agent": "Mozilla/5.0 (compatible; JobHuntScanner/1.0)" },
        });
        if (!res.ok) {
          console.warn(`[RSS] HTTP ${res.status} from ${feedUrl}`);
          continue;
        }
        const xml = await res.text();
        const items = xml.match(/<(item|entry)\b[\s\S]*?<\/\1>/gi) || [];

        for (const item of items) {
          const title = stripHtml(extractTag(item, "title"));
          if (!isRelevantEngineeringRole(title, config.keywords)) continue;

          const link = extractLink(item);
          const description = stripHtml(
            extractTag(item, "description") ||
              extractTag(item, "content") ||
              extractTag(item, "summary") ||
              title
          );
          const pubDate = extractTag(item, "pubDate") || extractTag(item, "updated");

          results.push({
            title,
            company: "RSS Listing",
            location: "Israel",
            description,
            sourceUrl: link,
            sourceName: "RSS",
            postedAt: pubDate || undefined,
            rawData: { feedUrl },
          });
        }
      } catch (error) {
        console.error(`[RSS] Error fetching ${feedUrl}:`, error);
      }
    }

    return results;
  }
}
