import type { JobSource, JobResult, ScanConfig } from "../types";
import {
  isOverSeniorRole,
  isRelevantEngineeringRole,
  isStaffingAgency,
  matchesLocation,
  requiresTooMuchExperience,
  stripHtml,
} from "../utils";

interface JobicyJob {
  id: number;
  url: string;
  jobTitle: string;
  companyName: string;
  jobGeo?: string;
  jobLevel?: string;
  jobExcerpt?: string;
  jobDescription?: string;
  pubDate?: string;
  annualSalaryMin?: string;
  annualSalaryMax?: string;
  salaryCurrency?: string;
}

interface RemotiveJob {
  id: number;
  url: string;
  title: string;
  company_name: string;
  candidate_required_location?: string;
  salary?: string;
  publication_date?: string;
  description?: string;
}

/**
 * Free public job APIs aggregator (Jobicy + Remotive)
 * Strictly restricted to Israel / Central Israel locations (excludes global Anywhere/EMEA roles).
 */
export class GoogleJobsSource implements JobSource {
  name = "Public Job APIs";

  async search(config: ScanConfig): Promise<JobResult[]> {
    const results: JobResult[] = [];

    for (const endpoint of [
      "https://jobicy.com/api/v2/remote-jobs?count=50&geo=israel",
      "https://jobicy.com/api/v2/remote-jobs?count=50&industry=engineering",
    ]) {
      try {
        const res = await fetch(endpoint, {
          headers: { "User-Agent": "Mozilla/5.0 (compatible; JobHuntScanner/1.0)" },
        });
        if (!res.ok) continue;
        const data = (await res.json()) as { jobs?: JobicyJob[] };
        for (const job of data.jobs || []) {
          const geo = job.jobGeo || "";
          const description = stripHtml(job.jobDescription || job.jobExcerpt || job.jobTitle);
          if (
            isStaffingAgency(job.companyName, job.jobDescription) ||
            !matchesLocation(geo, config.locations) ||
            !isRelevantEngineeringRole(job.jobTitle, config.keywords) ||
            isOverSeniorRole(job.jobTitle, config.seniority || "junior") ||
            requiresTooMuchExperience(description, config.seniority || "junior")
          ) {
            continue;
          }

          const salary =
            job.annualSalaryMin && job.annualSalaryMax
              ? `${job.annualSalaryMin}-${job.annualSalaryMax} ${job.salaryCurrency || ""}`.trim()
              : undefined;

          results.push({
            title: job.jobTitle,
            company: job.companyName,
            location: geo,
            description,
            sourceUrl: job.url,
            sourceName: "Jobicy",
            postedAt: job.pubDate,
            salary,
            rawData: job as unknown as Record<string, unknown>,
          });
        }
      } catch (error) {
        console.error(`[PublicJobAPIs] Jobicy error (${endpoint}):`, error);
      }
    }

    for (const term of ["embedded", "hardware", "systems engineer"]) {
      try {
        const res = await fetch(
          `https://remotive.com/api/remote-jobs?search=${encodeURIComponent(term)}`,
          { headers: { "User-Agent": "Mozilla/5.0 (compatible; JobHuntScanner/1.0)" } }
        );
        if (!res.ok) continue;
        const data = (await res.json()) as { jobs?: RemotiveJob[] };
        for (const job of data.jobs || []) {
          const geo = job.candidate_required_location || "";
          const description = stripHtml(job.description || job.title);
          if (
            isStaffingAgency(job.company_name, job.description) ||
            !matchesLocation(geo, config.locations) ||
            !isRelevantEngineeringRole(job.title, config.keywords) ||
            isOverSeniorRole(job.title, config.seniority || "junior") ||
            requiresTooMuchExperience(description, config.seniority || "junior")
          ) {
            continue;
          }

          results.push({
            title: job.title,
            company: job.company_name,
            location: geo,
            description,
            sourceUrl: job.url,
            sourceName: "Remotive",
            postedAt: job.publication_date,
            salary: job.salary || undefined,
            rawData: job as unknown as Record<string, unknown>,
          });
        }
      } catch (error) {
        console.error(`[PublicJobAPIs] Remotive error (${term}):`, error);
      }
    }

    return results;
  }
}
