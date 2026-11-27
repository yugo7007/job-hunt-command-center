import type { gmail_v1 } from "googleapis";
import { GmailClient } from "./client";

export interface LinkedInAlertJob {
  jobId: string;
  title: string;
  company: string;
  location: string;
  url: string;
  alertContext?: string;
  highlights: string[];
  emailSubject: string;
  emailDate: string;
  gmailMessageId: string;
}

export interface LinkedInAlertEmailMeta {
  emailSubject: string;
  emailDate: string;
  gmailMessageId: string;
}

export interface FetchLinkedInAlertsOptions {
  lookbackDays?: number;
  maxEmails?: number;
}

const JOB_VIEW_URL_REGEX =
  /https?:\/\/(?:[a-z0-9-]+\.)?linkedin\.com\/(?:comm\/)?jobs\/view\/(\d+)/i;

const BANNER_PREFIXES = [
  /^your job alert for\b/i,
  /^top job picks for you\b/i,
  /^jobs similar to\b/i,
  /^new jobs match\b/i,
  /^based on your profile\b/i,
  /^recommended for you\b/i,
];

const FOOTER_PREFIXES = [
  /^see all jobs on linkedin\b/i,
  /^manage your job alerts\b/i,
  /^unsubscribe\b/i,
  /^this email was intended for\b/i,
  /^learn why we included this\b/i,
];

function canonicalJobUrl(jobId: string): string {
  return `https://www.linkedin.com/jobs/view/${jobId}/`;
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&nbsp;/gi, " ")
    .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code)));
}

function stripTags(input: string): string {
  return decodeHtmlEntities(input.replace(/<[^>]+>/g, " "))
    .replace(/\s+/g, " ")
    .trim();
}

function isBannerLine(line: string): boolean {
  return BANNER_PREFIXES.some((re) => re.test(line));
}

function isFooterLine(line: string): boolean {
  return FOOTER_PREFIXES.some((re) => re.test(line));
}

function extractBodyParts(
  part: gmail_v1.Schema$MessagePart | undefined,
  out: { text: string; html: string }
): void {
  if (!part) return;
  if (part.mimeType === "text/plain" && part.body?.data) {
    out.text += Buffer.from(part.body.data, "base64url").toString("utf8") + "\n";
  }
  if (part.mimeType === "text/html" && part.body?.data) {
    out.html += Buffer.from(part.body.data, "base64url").toString("utf8") + "\n";
  }
  if (part.parts) {
    for (const child of part.parts) {
      extractBodyParts(child, out);
    }
  }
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
 * Parses a LinkedIn job-alert plain-text email body into structured job cards.
 * Strips personal tracking/OTP query parameters and normalizes each link to
 * https://www.linkedin.com/jobs/view/<jobId>/.
 */
export function parseLinkedInAlertText(
  text: string,
  meta: LinkedInAlertEmailMeta
): LinkedInAlertJob[] {
  if (!text) return [];

  const normalized = text.replace(/\r\n/g, "\n").replace(/\r/g, "\n");
  const alertMatch = normalized.match(/Your job alert for ([^\n]+)/i);
  const alertContext = alertMatch ? alertMatch[1].trim() : undefined;

  const blocks = normalized.split(/^\s*-{10,}\s*$/m);
  const seenIds = new Set<string>();
  const jobs: LinkedInAlertJob[] = [];

  for (const block of blocks) {
    const urlMatch = block.match(JOB_VIEW_URL_REGEX);
    if (!urlMatch) continue;

    const jobId = urlMatch[1];
    if (seenIds.has(jobId)) continue;

    const rawLines = block
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean);

    const cardLines: string[] = [];
    for (const line of rawLines) {
      if (/^View job:/i.test(line) || JOB_VIEW_URL_REGEX.test(line)) {
        break;
      }
      if (isFooterLine(line) || isBannerLine(line)) {
        continue;
      }
      cardLines.push(line);
    }

    if (cardLines.length === 0) continue;

    const title = cardLines[0];
    const company = cardLines[1] || "Unknown Company";
    const location = cardLines[2] || "";
    const highlights = cardLines.slice(3);

    seenIds.add(jobId);
    jobs.push({
      jobId,
      title,
      company,
      location,
      url: canonicalJobUrl(jobId),
      alertContext,
      highlights,
      emailSubject: meta.emailSubject,
      emailDate: meta.emailDate,
      gmailMessageId: meta.gmailMessageId,
    });
  }

  return jobs;
}

/**
 * Fallback parser for LinkedIn job-alert HTML emails when no text/plain part is available.
 */
export function parseLinkedInAlertHtml(
  html: string,
  meta: LinkedInAlertEmailMeta
): LinkedInAlertJob[] {
  if (!html) return [];

  const seenIds = new Set<string>();
  const jobs: LinkedInAlertJob[] = [];
  const anchorRegex =
    /<a\b[^>]*href=["']([^"']*linkedin\.com\/(?:comm\/)?jobs\/view\/(\d+)[^"']*)["'][^>]*>([\s\S]*?)<\/a>/gi;

  let match: RegExpExecArray | null;
  while ((match = anchorRegex.exec(html)) !== null) {
    const jobId = match[2];
    if (seenIds.has(jobId)) continue;

    const innerText = stripTags(match[3]);
    if (!innerText || /^view job$/i.test(innerText)) continue;

    // Inspect nearby text immediately following the anchor for company/location lines
    const trailingSnippet = html.slice(match.index + match[0].length, match.index + match[0].length + 600);
    const trailingText = decodeHtmlEntities(
      trailingSnippet
        .replace(/<(?:br|\/p|\/div|\/tr|\/td|\/span|\/li)[^>]*>/gi, "\n")
        .replace(/<[^>]+>/g, " ")
    );
    const nearbyLines = trailingText
      .split("\n")
      .map((l) => l.replace(/\s+/g, " ").trim())
      .filter((l) => l && !isFooterLine(l) && !isBannerLine(l) && !/^view job$/i.test(l));

    const parts = innerText.split(/\s*[·|]\s*/).filter(Boolean);
    const title = parts[0] || innerText;
    const company = parts[1] || nearbyLines[0] || "Unknown Company";
    const location = parts[2] || nearbyLines[1] || "";

    seenIds.add(jobId);
    jobs.push({
      jobId,
      title,
      company,
      location,
      url: canonicalJobUrl(jobId),
      highlights: nearbyLines.slice(2, 4),
      emailSubject: meta.emailSubject,
      emailDate: meta.emailDate,
      gmailMessageId: meta.gmailMessageId,
    });
  }

  return jobs;
}

/**
 * Reads LinkedIn Job Alert digest emails from Gmail and extracts deduplicated job leads.
 */
export class LinkedInAlertsReader {
  private gmail: GmailClient;

  constructor(gmail: GmailClient) {
    this.gmail = gmail;
  }

  async fetchRecentAlertJobs(
    options: FetchLinkedInAlertsOptions = {}
  ): Promise<LinkedInAlertJob[]> {
    const lookbackDays = options.lookbackDays ?? 3;
    const maxEmails = options.maxEmails ?? 20;

    const query = `from:(jobalerts-noreply@linkedin.com OR jobs-noreply@linkedin.com OR jobs-listings@linkedin.com) newer_than:${lookbackDays}d`;
    const messageRefs = await this.gmail.searchMessages(query, maxEmails);

    if (messageRefs.length === 0) {
      return [];
    }

    const dedupedById = new Map<string, LinkedInAlertJob>();

    for (const ref of messageRefs) {
      if (!ref.id) continue;
      const full = await this.gmail.getMessage(ref.id);
      const headers = full.payload?.headers;
      const emailSubject = getHeader(headers, "Subject") || "LinkedIn Job Alert";
      const emailDate = getHeader(headers, "Date") || new Date().toISOString();

      const bodyParts = { text: "", html: "" };
      extractBodyParts(full.payload, bodyParts);

      const meta: LinkedInAlertEmailMeta = {
        emailSubject,
        emailDate,
        gmailMessageId: ref.id,
      };

      const parsed = bodyParts.text.trim()
        ? parseLinkedInAlertText(bodyParts.text, meta)
        : parseLinkedInAlertHtml(bodyParts.html, meta);

      for (const job of parsed) {
        if (!dedupedById.has(job.jobId)) {
          dedupedById.set(job.jobId, job);
        }
      }
    }

    return Array.from(dedupedById.values());
  }
}
