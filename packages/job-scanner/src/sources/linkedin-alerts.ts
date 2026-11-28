import { GmailClient, LinkedInAlertsReader } from "gmail-client";
import type { JobResult, JobSource, ScanConfig } from "../types";
import {
  isOverSeniorRole,
  isRelevantEngineeringRole,
  isStaffingAgency,
  matchesLocation,
} from "../utils";

export interface LinkedInAlertsOptions {
  clientId: string;
  clientSecret: string;
  refreshToken: string;
  lookbackDays?: number;
  maxEmails?: number;
}

/**
 * Extracts LinkedIn job postings from LinkedIn Job Alert digest emails in Gmail.
 * Acts as a free, TOS-safe LinkedIn feed via Gmail OAuth (no scraping or browser automation).
 */
export class LinkedInEmailAlertsSource implements JobSource {
  name = "LinkedIn Email Alerts";
  private options: LinkedInAlertsOptions;

  constructor(options: LinkedInAlertsOptions) {
    this.options = options;
  }

  async search(config: ScanConfig): Promise<JobResult[]> {
    if (!this.options.clientId || !this.options.clientSecret || !this.options.refreshToken) {
      return [];
    }

    const gmail = new GmailClient(
      this.options.clientId,
      this.options.clientSecret,
      this.options.refreshToken
    );
    const reader = new LinkedInAlertsReader(gmail);
    const alertJobs = await reader.fetchRecentAlertJobs({
      lookbackDays: this.options.lookbackDays ?? 3,
      maxEmails: this.options.maxEmails ?? 20,
    });

    const results: JobResult[] = [];

    for (const job of alertJobs) {
      if (isStaffingAgency(job.company, job.highlights.join(" "))) continue;
      const locationForMatch = job.location || job.alertContext || "";
      if (!matchesLocation(locationForMatch, config.locations)) continue;
      if (!isRelevantEngineeringRole(job.title, config.keywords)) continue;
      if (isOverSeniorRole(job.title, config.seniority || "junior")) continue;

      const descriptionLines = [
        `${job.title} at ${job.company}`,
        job.location ? `Location: ${job.location}` : "",
        job.alertContext ? `LinkedIn Alert: ${job.alertContext}` : "",
        ...job.highlights,
      ].filter(Boolean);

      results.push({
        title: job.title,
        company: job.company,
        location: job.location || "Israel",
        description: descriptionLines.join("\n"),
        sourceUrl: job.url,
        sourceName: "LinkedIn Alerts",
        postedAt: job.emailDate,
        rawData: {
          linkedin_job_id: job.jobId,
          alert_context: job.alertContext,
          highlights: job.highlights,
          gmail_message_id: job.gmailMessageId,
          email_subject: job.emailSubject,
        },
      });
    }

    return results;
  }
}
