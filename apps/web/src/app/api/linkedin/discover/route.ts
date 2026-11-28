import { NextResponse } from "next/server";
import { GmailClient, LinkedInAlertsReader } from "gmail-client";
import {
  isChipDesignRole,
  isOverSeniorRole,
  isRelevantEngineeringRole,
  isStaffingAgency,
  matchesLocation,
  type ScanConfig,
} from "job-scanner";
import { createAdminSupabaseClient } from "@/lib/server/supabase-admin";

export const runtime = "nodejs";
export const maxDuration = 60;

export interface DiscoveredCompanyCandidate {
  name: string;
  roles: string[];
  locations: string[];
  suggestedCareerUrl: string | null;
  atsType: string | null;
}

const KNOWN_COMPANY_BOARDS: { match: RegExp; url: string; ats: string }[] = [
  { match: /^solaredge/i, url: "https://www.comeet.com/jobs/SolarEdge/71.00A", ats: "Comeet" },
  { match: /^drivenets/i, url: "https://www.comeet.com/jobs/drivenets/72.006", ats: "Comeet" },
  { match: /^uveye/i, url: "https://www.comeet.com/jobs/uveye/92.00F", ats: "Comeet" },
  { match: /^mobileye/i, url: "https://jobs.eu.lever.co/mobileye", ats: "Lever EU" },
];

const DEFAULT_LOCATIONS = [
  "Tel Aviv",
  "Herzliya",
  "Kfar Saba",
  "Rishon LeZion",
  "Rehovot",
  "Ness Ziona",
  "Ashdod",
  "Raanana",
  "Petah Tikva",
  "Netanya",
];

const DEFAULT_KEYWORDS = [
  "System Engineer",
  "RF Engineer",
  "Embedded Systems Engineer",
  "Board Design Engineer",
  "PCB Design Engineer",
];

async function probeDirectAts(
  companyName: string
): Promise<{ url: string | null; ats: string | null }> {
  for (const known of KNOWN_COMPANY_BOARDS) {
    if (known.match.test(companyName.trim())) {
      return { url: known.url, ats: known.ats };
    }
  }

  const clean = companyName
    .toLowerCase()
    .replace(/\b(ltd|inc|corp|technologies|technology|systems|israel)\b/gi, "")
    .replace(/[^a-z0-9]/g, "")
    .trim();

  if (!clean || clean.length < 2) {
    return { url: null, ats: null };
  }

  const probes: { url: string; checkUrl: string; ats: string; validate: (txt: string) => boolean }[] = [
    {
      url: `https://jobs.eu.lever.co/${clean}`,
      checkUrl: `https://api.eu.lever.co/v0/postings/${clean}?mode=json`,
      ats: "Lever EU",
      validate: (t) => t.startsWith("[") && t.length > 5,
    },
    {
      url: `https://jobs.lever.co/${clean}`,
      checkUrl: `https://api.lever.co/v0/postings/${clean}?mode=json`,
      ats: "Lever",
      validate: (t) => t.startsWith("[") && t.length > 5,
    },
    {
      url: `https://boards.greenhouse.io/${clean}`,
      checkUrl: `https://boards-api.greenhouse.io/v1/boards/${clean}/jobs`,
      ats: "Greenhouse",
      validate: (t) => t.includes('"jobs"'),
    },
    {
      url: `https://boards.eu.greenhouse.io/${clean}`,
      checkUrl: `https://boards-api.eu.greenhouse.io/v1/boards/${clean}/jobs`,
      ats: "Greenhouse EU",
      validate: (t) => t.includes('"jobs"'),
    },
    {
      url: `https://jobs.ashbyhq.com/${clean}`,
      checkUrl: `https://api.ashbyhq.com/posting-api/job-board/${clean}`,
      ats: "Ashby",
      validate: (t) => t.includes('"jobs"'),
    },
  ];

  const settled = await Promise.allSettled(
    probes.map(async (p) => {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 3500);
      try {
        const res = await fetch(p.checkUrl, {
          signal: controller.signal,
          headers: { "User-Agent": "Mozilla/5.0 (compatible; JobHuntScanner/1.0)" },
        });
        if (!res.ok) return null;
        const txt = await res.text();
        return p.validate(txt) ? { url: p.url, ats: p.ats } : null;
      } finally {
        clearTimeout(timeout);
      }
    })
  );

  for (const r of settled) {
    if (r.status === "fulfilled" && r.value) return r.value;
  }

  return { url: null, ats: null };
}

export async function POST() {
  try {
    const clientId = process.env.GMAIL_CLIENT_ID;
    const clientSecret = process.env.GMAIL_CLIENT_SECRET;
    const refreshToken = process.env.GMAIL_REFRESH_TOKEN;

    if (!clientId || !clientSecret || !refreshToken) {
      return NextResponse.json(
        { error: "Gmail OAuth credentials are not configured." },
        { status: 400 }
      );
    }

    const { supabase } = createAdminSupabaseClient();
    const [{ data: cfgRow }, { data: existingCompanies }] = await Promise.all([
      supabase
        .from("search_configs")
        .select("keywords, locations, seniority")
        .eq("active", true)
        .limit(1)
        .maybeSingle(),
      supabase.from("target_companies").select("name"),
    ]);

    const scanConfig: ScanConfig = {
      keywords: cfgRow?.keywords?.length ? cfgRow.keywords : DEFAULT_KEYWORDS,
      locations: cfgRow?.locations?.length ? cfgRow.locations : DEFAULT_LOCATIONS,
      seniority: cfgRow?.seniority || "junior",
    };

    const existingNames = new Set(
      (existingCompanies || []).map((c) => c.name.toLowerCase().trim())
    );

    const gmail = new GmailClient(clientId, clientSecret, refreshToken);
    const reader = new LinkedInAlertsReader(gmail);
    const alertJobs = await reader.fetchRecentAlertJobs({
      lookbackDays: 14,
      maxEmails: 30,
    });

    const grouped = new Map<
      string,
      { name: string; roles: Set<string>; locations: Set<string> }
    >();

    for (const job of alertJobs) {
      const company = job.company.trim();
      if (!company || company === "Unknown Company") continue;
      if (isStaffingAgency(company, job.highlights.join(" "))) continue;
      if (isChipDesignRole(job.title)) continue;
      if (!isRelevantEngineeringRole(job.title, scanConfig.keywords)) continue;
      if (isOverSeniorRole(job.title, scanConfig.seniority || "junior")) continue;
      if (!matchesLocation(job.location || job.alertContext || "", scanConfig.locations)) continue;

      const key = company.toLowerCase();
      if (existingNames.has(key)) continue;

      const entry = grouped.get(key) || {
        name: company,
        roles: new Set<string>(),
        locations: new Set<string>(),
      };
      entry.roles.add(job.title);
      if (job.location) entry.locations.add(job.location);
      grouped.set(key, entry);
    }

    const candidatesList = Array.from(grouped.values()).slice(0, 12);
    const companies: DiscoveredCompanyCandidate[] = await Promise.all(
      candidatesList.map(async (item) => {
        const probe = await probeDirectAts(item.name);
        return {
          name: item.name,
          roles: Array.from(item.roles),
          locations: Array.from(item.locations),
          suggestedCareerUrl: probe.url,
          atsType: probe.ats,
        };
      })
    );

    return NextResponse.json({ ok: true, companies });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Company discovery failed.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
