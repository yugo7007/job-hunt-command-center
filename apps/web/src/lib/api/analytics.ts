import { format, subDays, startOfDay } from "date-fns";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import type { JobStatus } from "@/lib/types";

export interface StageCount {
  stage: JobStatus;
  label: string;
  count: number;
  fill: string;
}

export interface ScoreBucket {
  range: string;
  count: number;
}

export interface DailyActivityPoint {
  date: string;
  discovered: number;
  applied: number;
}

export interface CompanyStat {
  company: string;
  count: number;
  avgScore: number;
}

export interface SourceStat {
  source: string;
  count: number;
}

export interface FollowUpItem {
  applicationId: string;
  jobId: string;
  title: string;
  company: string;
  followUpDate: string;
  overdue: boolean;
}

export interface AnalyticsData {
  totalJobs: number;
  avgMatchScore: number;
  totalApplications: number;
  appliedThisWeek: number;
  interviews: number;
  offers: number;
  responseRate: number;
  interviewRate: number;
  tailoredResumesCount: number;
  stageBreakdown: StageCount[];
  scoreBuckets: ScoreBucket[];
  dailyActivity: DailyActivityPoint[];
  topCompanies: CompanyStat[];
  sourceBreakdown: SourceStat[];
  upcomingFollowUps: FollowUpItem[];
}

const STAGE_META: { stage: JobStatus; label: string; fill: string }[] = [
  { stage: "new", label: "New Matches", fill: "#3b82f6" },
  { stage: "reviewing", label: "Reviewing", fill: "#f59e0b" },
  { stage: "applied", label: "Applied", fill: "#8b5cf6" },
  { stage: "interview", label: "Interview", fill: "#06b6d4" },
  { stage: "offer", label: "Offer", fill: "#10b981" },
  { stage: "rejected", label: "Rejected", fill: "#ef4444" },
];

export async function fetchAnalyticsData(): Promise<AnalyticsData> {
  if (!isSupabaseConfigured()) {
    throw new Error("Supabase environment variables are not configured.");
  }

  const supabase = createClient();
  const [
    { data: jobs, error: jobsErr },
    { data: applications, error: appsErr },
    { count: resumesCount, error: resErr },
    { data: inboundThreads, error: threadsErr },
  ] = await Promise.all([
    supabase
      .from("jobs")
      .select("id, title, company, source_name, match_score, status, found_at")
      .neq("status", "dismissed"),
    supabase
      .from("applications")
      .select("id, job_id, status, applied_at, follow_up_date, jobs(title, company)"),
    supabase.from("resumes").select("*", { count: "exact", head: true }),
    supabase
      .from("email_threads")
      .select("application_id")
      .eq("direction", "inbound"),
  ]);

  if (jobsErr) throw new Error(jobsErr.message);
  if (appsErr) throw new Error(appsErr.message);
  if (resErr) throw new Error(resErr.message);
  if (threadsErr) throw new Error(threadsErr.message);

  const jobList = jobs || [];
  const appList = applications || [];

  const totalJobs = jobList.length;
  const avgMatchScore =
    totalJobs > 0
      ? Math.round(
          jobList.reduce((sum, j) => sum + (j.match_score ?? 0), 0) / totalJobs
        )
      : 0;

  const sevenDaysAgoMs = Date.now() - 7 * 24 * 60 * 60 * 1000;
  const totalApplications = appList.length;
  const appliedThisWeek = appList.filter(
    (a) => a.applied_at && new Date(a.applied_at).getTime() >= sevenDaysAgoMs
  ).length;

  const interviews = appList.filter(
    (a) => a.status === "interview" || a.status === "offer"
  ).length;
  const offers = appList.filter((a) => a.status === "offer").length;

  const repliedAppIds = new Set(
    (inboundThreads || []).map((t) => t.application_id).filter(Boolean)
  );
  const respondedApps = appList.filter(
    (a) =>
      a.status === "interview" ||
      a.status === "offer" ||
      a.status === "rejected" ||
      repliedAppIds.has(a.id)
  ).length;

  const responseRate =
    totalApplications > 0
      ? Math.round((respondedApps / totalApplications) * 100)
      : 0;
  const interviewRate =
    totalApplications > 0 ? Math.round((interviews / totalApplications) * 100) : 0;

  // Stage breakdown
  const stageCounts = new Map<string, number>();
  for (const j of jobList) {
    stageCounts.set(j.status, (stageCounts.get(j.status) ?? 0) + 1);
  }
  const stageBreakdown: StageCount[] = STAGE_META.map((m) => ({
    ...m,
    count: stageCounts.get(m.stage) ?? 0,
  }));

  // Score distribution buckets
  const scoreBuckets: ScoreBucket[] = [
    { range: "0–49%", count: 0 },
    { range: "50–69%", count: 0 },
    { range: "70–79%", count: 0 },
    { range: "80–84%", count: 0 },
    { range: "85–100%", count: 0 },
  ];
  for (const j of jobList) {
    const s = j.match_score ?? 0;
    if (s < 50) scoreBuckets[0].count += 1;
    else if (s < 70) scoreBuckets[1].count += 1;
    else if (s < 80) scoreBuckets[2].count += 1;
    else if (s < 85) scoreBuckets[3].count += 1;
    else scoreBuckets[4].count += 1;
  }

  // Last 14 days activity
  const today = startOfDay(new Date());
  const dayMap = new Map<string, { discovered: number; applied: number }>();
  const orderedKeys: string[] = [];
  for (let i = 13; i >= 0; i--) {
    const d = subDays(today, i);
    const key = format(d, "MMM d");
    orderedKeys.push(key);
    dayMap.set(key, { discovered: 0, applied: 0 });
  }
  for (const j of jobList) {
    const key = format(new Date(j.found_at), "MMM d");
    const bucket = dayMap.get(key);
    if (bucket) bucket.discovered += 1;
  }
  for (const a of appList) {
    if (!a.applied_at) continue;
    const key = format(new Date(a.applied_at), "MMM d");
    const bucket = dayMap.get(key);
    if (bucket) bucket.applied += 1;
  }
  const dailyActivity: DailyActivityPoint[] = orderedKeys.map((date) => ({
    date,
    discovered: dayMap.get(date)?.discovered ?? 0,
    applied: dayMap.get(date)?.applied ?? 0,
  }));

  // Top companies
  const companyAgg = new Map<string, { count: number; totalScore: number }>();
  for (const j of jobList) {
    const key = j.company || "Unknown";
    const cur = companyAgg.get(key) ?? { count: 0, totalScore: 0 };
    cur.count += 1;
    cur.totalScore += j.match_score ?? 0;
    companyAgg.set(key, cur);
  }
  const topCompanies: CompanyStat[] = Array.from(companyAgg.entries())
    .map(([company, v]) => ({
      company,
      count: v.count,
      avgScore: Math.round(v.totalScore / v.count),
    }))
    .sort((a, b) => b.count - a.count || b.avgScore - a.avgScore)
    .slice(0, 8);

  // Source breakdown
  const sourceAgg = new Map<string, number>();
  for (const j of jobList) {
    const src = j.source_name || "Manual";
    sourceAgg.set(src, (sourceAgg.get(src) ?? 0) + 1);
  }
  const sourceBreakdown: SourceStat[] = Array.from(sourceAgg.entries())
    .map(([source, count]) => ({ source, count }))
    .sort((a, b) => b.count - a.count);

  // Follow-ups
  const endOfTodayMs = new Date().setHours(23, 59, 59, 999);
  const upcomingFollowUps: FollowUpItem[] = appList
    .filter(
      (a) =>
        a.follow_up_date &&
        (a.status === "applied" || a.status === "interview")
    )
    .map((a) => {
      const jobRel = Array.isArray(a.jobs) ? a.jobs[0] : a.jobs;
      const followDate = a.follow_up_date as string;
      return {
        applicationId: a.id,
        jobId: a.job_id,
        title: jobRel?.title || "Role",
        company: jobRel?.company || "Company",
        followUpDate: followDate,
        overdue: new Date(followDate).getTime() <= endOfTodayMs,
      };
    })
    .sort(
      (a, b) =>
        new Date(a.followUpDate).getTime() - new Date(b.followUpDate).getTime()
    );

  return {
    totalJobs,
    avgMatchScore,
    totalApplications,
    appliedThisWeek,
    interviews,
    offers,
    responseRate,
    interviewRate,
    tailoredResumesCount: resumesCount ?? 0,
    stageBreakdown,
    scoreBuckets,
    dailyActivity,
    topCompanies,
    sourceBreakdown,
    upcomingFollowUps,
  };
}

export async function snoozeFollowUp(
  applicationId: string,
  days = 3
): Promise<string> {
  const supabase = createClient();
  const nextDate = new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString();
  const { error } = await supabase
    .from("applications")
    .update({ follow_up_date: nextDate })
    .eq("id", applicationId);
  if (error) throw new Error(error.message);
  return nextDate;
}

export async function clearFollowUp(applicationId: string): Promise<void> {
  const supabase = createClient();
  const { error } = await supabase
    .from("applications")
    .update({ follow_up_date: null })
    .eq("id", applicationId);
  if (error) throw new Error(error.message);
}
