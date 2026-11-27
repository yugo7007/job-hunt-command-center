"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { format } from "date-fns";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  ResponsiveContainer,
  AreaChart,
  Area,
  Cell,
} from "recharts";
import {
  Briefcase,
  Send,
  TrendingUp,
  Calendar,
  FileText,
  Clock,
  Check,
  AlertCircle,
  RefreshCw,
} from "lucide-react";
import { toast } from "sonner";
import {
  clearFollowUp,
  fetchAnalyticsData,
  snoozeFollowUp,
  type AnalyticsData,
} from "@/lib/api/analytics";

export function AnalyticsClient() {
  const [data, setData] = useState<AnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setError(null);
    try {
      const result = await fetchAnalyticsData();
      setData(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load analytics.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSnooze = async (applicationId: string) => {
    try {
      const nextDate = await snoozeFollowUp(applicationId, 3);
      setData((prev) =>
        prev
          ? {
              ...prev,
              upcomingFollowUps: prev.upcomingFollowUps.map((f) =>
                f.applicationId === applicationId
                  ? { ...f, followUpDate: nextDate, overdue: false }
                  : f
              ),
            }
          : prev
      );
      toast.success("Follow-up snoozed by 3 days");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to snooze follow-up.");
    }
  };

  const handleClear = async (applicationId: string) => {
    try {
      await clearFollowUp(applicationId);
      setData((prev) =>
        prev
          ? {
              ...prev,
              upcomingFollowUps: prev.upcomingFollowUps.filter(
                (f) => f.applicationId !== applicationId
              ),
            }
          : prev
      );
      toast.success("Follow-up marked done");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to clear follow-up.");
    }
  };

  return (
    <div className="container mx-auto px-4 py-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Analytics &amp; Pipeline Insights</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Live conversion metrics, score distribution, and upcoming follow-up reminders.
          </p>
        </div>

        <button
          type="button"
          onClick={() => loadData()}
          className="inline-flex items-center gap-1.5 rounded-lg border bg-card px-3 py-2 text-sm font-medium hover:bg-accent"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
          Refresh
        </button>
      </div>

      {error && (
        <div className="flex items-center justify-between rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          <span className="inline-flex items-center gap-2">
            <AlertCircle className="h-4 w-4" /> {error}
          </span>
          <button
            type="button"
            onClick={() => loadData()}
            className="rounded-md bg-background px-3 py-1 text-xs font-medium text-foreground border"
          >
            Retry
          </button>
        </div>
      )}

      {loading || !data ? (
        <div className="grid gap-4 md:grid-cols-5">
          {[1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="h-24 rounded-xl border bg-muted/30 animate-pulse" />
          ))}
        </div>
      ) : (
        <>
          {/* KPI Cards */}
          <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
            <div className="rounded-xl border border-border/80 bg-card p-4">
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>Tracked Jobs</span>
                <Briefcase className="h-4 w-4 text-blue-400" />
              </div>
              <p className="text-2xl font-bold mt-2">{data.totalJobs}</p>
              <p className="text-xs text-muted-foreground mt-1">
                Avg score: {data.avgMatchScore}%
              </p>
            </div>

            <div className="rounded-xl border border-border/80 bg-card p-4">
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>Applications Sent</span>
                <Send className="h-4 w-4 text-violet-400" />
              </div>
              <p className="text-2xl font-bold mt-2">{data.totalApplications}</p>
              <p className="text-xs text-muted-foreground mt-1">
                {data.appliedThisWeek} this week
              </p>
            </div>

            <div className="rounded-xl border border-border/80 bg-card p-4">
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>Response Rate</span>
                <TrendingUp className="h-4 w-4 text-emerald-400" />
              </div>
              <p className="text-2xl font-bold mt-2">{data.responseRate}%</p>
              <p className="text-xs text-muted-foreground mt-1">
                Replies or stage updates
              </p>
            </div>

            <div className="rounded-xl border border-border/80 bg-card p-4">
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>Interview Rate</span>
                <Calendar className="h-4 w-4 text-cyan-400" />
              </div>
              <p className="text-2xl font-bold mt-2">{data.interviewRate}%</p>
              <p className="text-xs text-muted-foreground mt-1">
                {data.interviews} interview(s) · {data.offers} offer(s)
              </p>
            </div>

            <div className="rounded-xl border border-border/80 bg-card p-4 col-span-2 md:col-span-1">
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>Tailored Resumes</span>
                <FileText className="h-4 w-4 text-amber-400" />
              </div>
              <p className="text-2xl font-bold mt-2">{data.tailoredResumesCount}</p>
              <p className="text-xs text-muted-foreground mt-1">
                <Link href="/resumes" className="text-blue-400 hover:underline">
                  Open Vault →
                </Link>
              </p>
            </div>
          </div>

          {/* Charts Row 1 */}
          <div className="grid gap-6 lg:grid-cols-2">
            <div className="rounded-xl border border-border/80 bg-card p-5">
              <h2 className="font-semibold text-sm mb-4">Pipeline Stage Breakdown</h2>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.stageBreakdown} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
                    <XAxis dataKey="label" tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} />
                    <Tooltip
                      cursor={{ fill: "hsl(var(--accent) / 0.45)" }}
                      contentStyle={{
                        backgroundColor: "hsl(var(--popover))",
                        borderColor: "hsl(var(--border))",
                        borderRadius: "0.5rem",
                        color: "hsl(var(--popover-foreground))",
                      }}
                      labelStyle={{ color: "hsl(var(--muted-foreground))", fontWeight: 600, marginBottom: 4 }}
                      itemStyle={{ color: "hsl(var(--popover-foreground))" }}
                    />
                    <Bar dataKey="count" radius={[6, 6, 0, 0]}>
                      {data.stageBreakdown.map((entry) => (
                        <Cell key={entry.stage} fill={entry.fill} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="rounded-xl border border-border/80 bg-card p-5">
              <h2 className="font-semibold text-sm mb-4">AI Match Score Distribution</h2>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.scoreBuckets} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
                    <XAxis dataKey="range" tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} />
                    <Tooltip
                      cursor={{ fill: "hsl(var(--accent) / 0.45)" }}
                      contentStyle={{
                        backgroundColor: "hsl(var(--popover))",
                        borderColor: "hsl(var(--border))",
                        borderRadius: "0.5rem",
                        color: "hsl(var(--popover-foreground))",
                      }}
                      labelStyle={{ color: "hsl(var(--muted-foreground))", fontWeight: 600, marginBottom: 4 }}
                      itemStyle={{ color: "hsl(var(--popover-foreground))" }}
                    />
                    <Bar dataKey="count" fill="#3b82f6" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* 14-Day Activity Chart */}
          <div className="rounded-xl border border-border/80 bg-card p-5">
            <h2 className="font-semibold text-sm mb-4">14-Day Activity (Jobs Discovered vs Applied)</h2>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={data.dailyActivity} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
                  <XAxis dataKey="date" tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} />
                  <Tooltip
                    cursor={{ stroke: "hsl(var(--border))", strokeWidth: 1 }}
                    contentStyle={{
                      backgroundColor: "hsl(var(--popover))",
                      borderColor: "hsl(var(--border))",
                      borderRadius: "0.5rem",
                      color: "hsl(var(--popover-foreground))",
                    }}
                    labelStyle={{ color: "hsl(var(--muted-foreground))", fontWeight: 600, marginBottom: 4 }}
                    itemStyle={{ color: "hsl(var(--popover-foreground))" }}
                  />
                  <Area
                    type="monotone"
                    dataKey="discovered"
                    name="Discovered"
                    stroke="#3b82f6"
                    fill="#3b82f6"
                    fillOpacity={0.2}
                  />
                  <Area
                    type="monotone"
                    dataKey="applied"
                    name="Applied"
                    stroke="#8b5cf6"
                    fill="#8b5cf6"
                    fillOpacity={0.25}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Bottom Row: Top Companies, Sources, Follow-ups */}
          <div className="grid gap-6 lg:grid-cols-3">
            <div className="rounded-xl border bg-card p-5 shadow-sm">
              <h2 className="font-semibold text-sm mb-3">Top Companies</h2>
              {data.topCompanies.length === 0 ? (
                <p className="text-xs text-muted-foreground">No jobs tracked yet.</p>
              ) : (
                <div className="space-y-2">
                  {data.topCompanies.map((c) => (
                    <div
                      key={c.company}
                      className="flex items-center justify-between text-sm border-b last:border-b-0 pb-2 last:pb-0"
                    >
                      <span className="font-medium truncate pr-2">{c.company}</span>
                      <span className="text-xs text-muted-foreground whitespace-nowrap">
                        {c.count} role(s) · avg {c.avgScore}%
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="rounded-xl border bg-card p-5 shadow-sm">
              <h2 className="font-semibold text-sm mb-3">Discovery Sources</h2>
              {data.sourceBreakdown.length === 0 ? (
                <p className="text-xs text-muted-foreground">No sources recorded yet.</p>
              ) : (
                <div className="space-y-2">
                  {data.sourceBreakdown.map((s) => (
                    <div
                      key={s.source}
                      className="flex items-center justify-between text-sm border-b last:border-b-0 pb-2 last:pb-0"
                    >
                      <span className="font-medium truncate pr-2">{s.source}</span>
                      <span className="rounded-full bg-muted px-2.5 py-0.5 text-xs font-medium">
                        {s.count}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="rounded-xl border bg-card p-5 shadow-sm">
              <h2 className="font-semibold text-sm mb-3">Follow-up Reminders Queue</h2>
              {data.upcomingFollowUps.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  No follow-ups scheduled. Open any job card to set a follow-up reminder date.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {data.upcomingFollowUps.map((item) => (
                    <div
                      key={item.applicationId}
                      className={`rounded-lg border p-3 text-xs space-y-2 ${
                        item.overdue ? "border-amber-500/30 bg-amber-500/10" : ""
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="font-semibold text-sm leading-tight">{item.title}</p>
                          <p className="text-muted-foreground">{item.company}</p>
                        </div>
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-medium ${
                            item.overdue
                              ? "bg-amber-500/20 text-amber-300"
                              : "bg-muted text-muted-foreground"
                          }`}
                        >
                          <Clock className="h-3 w-3" />
                          {format(new Date(item.followUpDate), "MMM d")}
                        </span>
                      </div>

                      <div className="flex items-center justify-between pt-1">
                        <Link
                          href="/dashboard"
                          className="text-blue-400 font-medium hover:underline"
                        >
                          Open Board →
                        </Link>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleSnooze(item.applicationId)}
                            className="rounded border border-border bg-surface px-2 py-0.5 text-foreground hover:bg-accent"
                          >
                            Snooze +3d
                          </button>
                          <button
                            type="button"
                            onClick={() => handleClear(item.applicationId)}
                            className="inline-flex items-center gap-0.5 rounded bg-emerald-600 text-white px-2 py-0.5 hover:bg-emerald-700"
                          >
                            <Check className="h-3 w-3" /> Done
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
