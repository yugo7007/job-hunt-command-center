import { GmailClient } from "./client";

export interface TrackedApplicationRef {
  applicationId: string;
  jobId: string;
  company: string;
  title: string;
}

export interface TrackedEmailMatch {
  gmailMessageId: string;
  gmailThreadId: string;
  subject: string;
  from: string;
  snippet: string;
  matchedApplicationId: string;
  matchedJobId: string;
  company: string;
}

function getHeader(
  headers: { name?: string | null; value?: string | null }[] | undefined,
  targetName: string
): string {
  const found = (headers || []).find(
    (h) => h.name?.toLowerCase() === targetName.toLowerCase()
  );
  return found?.value || "";
}

/**
 * Checks recent Gmail inbound messages and matches them against tracked applications.
 */
export class EmailResponseTracker {
  private gmail: GmailClient;

  constructor(gmail: GmailClient) {
    this.gmail = gmail;
  }

  async checkForCompanyResponses(
    applications: TrackedApplicationRef[],
    sinceHours = 48
  ): Promise<TrackedEmailMatch[]> {
    if (applications.length === 0) return [];

    const messages = await this.gmail.checkForResponses(sinceHours);
    const matches: TrackedEmailMatch[] = [];

    for (const msgRef of messages.slice(0, 25)) {
      if (!msgRef.id) continue;
      const full = await this.gmail.getMessage(msgRef.id);
      const headers = full.payload?.headers;
      const subject = getHeader(headers, "Subject");
      const from = getHeader(headers, "From");
      const snippet = full.snippet || "";
      const haystack = `${from} ${subject} ${snippet}`.toLowerCase();

      const matchedApp = applications.find((app) => {
        const company = app.company.trim().toLowerCase();
        return company.length >= 2 && haystack.includes(company);
      });

      if (matchedApp) {
        matches.push({
          gmailMessageId: msgRef.id,
          gmailThreadId: full.threadId || msgRef.id,
          subject: subject || "(No subject)",
          from,
          snippet,
          matchedApplicationId: matchedApp.applicationId,
          matchedJobId: matchedApp.jobId,
          company: matchedApp.company,
        });
      }
    }

    return matches;
  }
}
