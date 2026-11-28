import { createHash } from "crypto";
import type { JobResult } from "./types";

/**
 * Generates a unique hash for a job posting to detect duplicates
 */
export function generateJobHash(job: JobResult): string {
  const normalized = `${job.title.toLowerCase().trim()}|${job.company.toLowerCase().trim()}|${job.location.toLowerCase().trim()}`;
  return createHash("sha256").update(normalized).digest("hex").substring(0, 16);
}

/**
 * Deduplicates jobs against existing database entries (by hash or canonical URL, including dismissed jobs).
 */
export function deduplicateJobs(
  newJobs: JobResult[],
  existingHashes: Set<string>,
  existingUrls: Set<string> = new Set()
): JobResult[] {
  const seenHashes = new Set<string>();
  const seenUrls = new Set<string>();
  const unique: JobResult[] = [];

  for (const job of newJobs) {
    const hash = generateJobHash(job);
    const url = (job.sourceUrl || "").trim().toLowerCase();
    if (existingHashes.has(hash) || seenHashes.has(hash)) continue;
    if (url && (existingUrls.has(url) || seenUrls.has(url))) continue;

    seenHashes.add(hash);
    if (url) seenUrls.add(url);
    unique.push(job);
  }

  return unique;
}
