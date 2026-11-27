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
 * Deduplicates jobs against existing database entries
 */
export function deduplicateJobs(
  newJobs: JobResult[],
  existingHashes: Set<string>
): JobResult[] {
  const seen = new Set<string>();
  const unique: JobResult[] = [];

  for (const job of newJobs) {
    const hash = generateJobHash(job);
    if (!existingHashes.has(hash) && !seen.has(hash)) {
      seen.add(hash);
      unique.push(job);
    }
  }

  return unique;
}
