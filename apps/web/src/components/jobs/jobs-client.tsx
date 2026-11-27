"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { formatDistanceToNow } from "date-fns";
import {
  Search,
  Plus,
  ExternalLink,
  MapPin,
  Sparkles,
  StickyNote,
  Calendar,
  AlertCircle,
} from "lucide-react";
import { toast } from "sonner";
import { fetchJobsWithDetails, updateJobStatus } from "@/lib/api/jobs";
import { JOB_STATUS_OPTIONS, type JobStatus, type JobWithDetails } from "@/lib/types";
import { AddJobModal } from "@/components/jobs/add-job-modal";
import { JobDetailDrawer } from "@/components/jobs/job-detail-drawer";

type SortMode = "newest" | "score" | "company";

function getScoreBadgeClass(score: number): string {
  if (score >= 85) return "bg-emerald-500/15 text-emerald-300 ring-1 ring-inset ring-emerald-500/25";
  if (score >= 70) return "bg-blue-500/15 text-blue-300 ring-1 ring-inset ring-blue-500/25";
  if (score >= 50) return "bg-amber-500/15 text-amber-300 ring-1 ring-inset ring-amber-500/25";
  return "bg-rose-500/15 text-rose-300 ring-1 ring-inset ring-rose-500/25";
}

export function JobsClient() {
  const [jobs, setJobs] = useState<JobWithDetails[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<JobStatus | "all">("all");
  const [minScore, setMinScore] = useState<number>(0);
  const [sortBy, setSortBy] = useState<SortMode>("newest");
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [selectedJob, setSelectedJob] = useState<JobWithDetails | null>(null);

  const loadJobs = useCallback(async () => {
    setError(null);
    try {
      const data = await fetchJobsWithDetails();
      setJobs(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load jobs.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadJobs();
  }, [loadJobs]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = jobs.filter((job) => {
      if (statusFilter !== "all" && job.status !== statusFilter) return false;
      if (job.match_score < minScore) return false;
      if (!q) return true;
      return (
        job.title.toLowerCase().includes(q) ||
        job.company.toLowerCase().includes(q) ||
        job.location.toLowerCase().includes(q)
      );
    });

    return [...list].sort((a, b) => {
      if (sortBy === "score") return b.match_score - a.match_score;
      if (sortBy === "company") return a.company.localeCompare(b.company);
      return new Date(b.found_at).getTime() - new Date(a.found_at).getTime();
    });
  }, [jobs, search, statusFilter, minScore, sortBy]);

  const handleStatusChange = async (job: JobWithDetails, newStatus: JobStatus) => {
    const prev = jobs;
    setJobs((items) =>
      items.map((item) => (item.id === job.id ? { ...item, status: newStatus } : item))
    );
    try {
      await updateJobStatus(job, newStatus);
      toast.success(`Updated ${job.company} to ${newStatus}`);
    } catch (err) {
      setJobs(prev);
      toast.error(err instanceof Error ? err.message : "Failed to update status.");
    }
  };

  return (
    <div className="container mx-auto px-4 py-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Jobs Feed</h1>
          <p className="text-sm text-muted-foreground mt-1">
            All tracked opportunities ({filtered.length} shown of {jobs.length} total).
          </p>
        </div>
        <button
          type="button"
          onClick={() => setAddModalOpen(true)}
          className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90"
        >
          <Plus className="h-4 w-4" />
          Add Job
        </button>
      </div>

      {/* Filters */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search role, company, city..."
            className="w-full rounded-lg border border-input bg-surface text-foreground pl-9 pr-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
          />
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as JobStatus | "all")}
          className="rounded-lg border border-input bg-surface text-foreground px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
        >
          <option value="all">All Stages</option>
          {JOB_STATUS_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>

        <select
          value={minScore}
          onChange={(e) => setMinScore(Number(e.target.value))}
          className="rounded-lg border border-input bg-surface text-foreground px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
        >
          <option value={0}>Any Match Score</option>
          <option value={70}>70%+ Match</option>
          <option value={80}>80%+ Match</option>
          <option value={85}>85%+ Hot Match</option>
        </select>

        <select
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value as SortMode)}
          className="rounded-lg border border-input bg-surface text-foreground px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
        >
          <option value="newest">Sort: Newest First</option>
          <option value="score">Sort: Highest Match Score</option>
          <option value="company">Sort: Company A–Z</option>
        </select>
      </div>

      {error && (
        <div className="flex items-center justify-between rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          <span className="inline-flex items-center gap-2">
            <AlertCircle className="h-4 w-4" /> {error}
          </span>
          <button
            type="button"
            onClick={() => loadJobs()}
            className="rounded-md bg-background px-3 py-1 text-xs font-medium text-foreground border"
          >
            Retry
          </button>
        </div>
      )}

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-20 rounded-xl border border-border/80 bg-surface animate-pulse" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-xl border border-border/80 bg-card p-10 text-center">
          <p className="font-semibold">No jobs match your filters</p>
          <p className="text-sm text-muted-foreground mt-1">
            Add your first job manually or wait for the next hourly scanner run.
          </p>
        </div>
      ) : (
        <>
          {/* Desktop Table */}
          <div className="hidden md:block rounded-xl border border-border/80 bg-card overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-surface text-xs text-muted-foreground border-b border-border/80">
                <tr>
                  <th className="text-left px-4 py-3 font-medium">Match</th>
                  <th className="text-left px-4 py-3 font-medium">Role &amp; Company</th>
                  <th className="text-left px-4 py-3 font-medium">Location</th>
                  <th className="text-left px-4 py-3 font-medium">Stage</th>
                  <th className="text-left px-4 py-3 font-medium">Added</th>
                  <th className="text-right px-4 py-3 font-medium">Link</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/70">
                {filtered.map((job) => (
                  <tr
                    key={job.id}
                    onClick={() => setSelectedJob(job)}
                    className="hover:bg-accent/40 cursor-pointer transition-colors"
                  >
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${getScoreBadgeClass(
                          job.match_score
                        )}`}
                      >
                        <Sparkles className="h-3 w-3" />
                        {job.match_score}%
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-medium flex items-center gap-1.5">
                        {job.title}
                        {job.notes && <StickyNote className="h-3.5 w-3.5 text-amber-400" />}
                        {job.follow_up_date && <Calendar className="h-3.5 w-3.5 text-blue-400" />}
                      </div>
                      <div className="text-xs text-muted-foreground">
                        {job.company} · {job.source_name || "Manual"}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">{job.location || "—"}</td>
                    <td className="px-4 py-3" onClick={(e) => e.stopPropagation()}>
                      <select
                        value={job.status}
                        onChange={(e) => handleStatusChange(job, e.target.value as JobStatus)}
                        className="rounded-md border border-input bg-surface text-foreground px-2 py-1 text-xs capitalize"
                      >
                        {JOB_STATUS_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="px-4 py-3 text-xs text-muted-foreground">
                      {formatDistanceToNow(new Date(job.found_at), { addSuffix: true })}
                    </td>
                    <td className="px-4 py-3 text-right" onClick={(e) => e.stopPropagation()}>
                      {job.source_url ? (
                        <a
                          href={job.source_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex p-1.5 rounded hover:bg-accent"
                        >
                          <ExternalLink className="h-4 w-4 text-muted-foreground" />
                        </a>
                      ) : (
                        "—"
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile Card List */}
          <div className="md:hidden space-y-3">
            {filtered.map((job) => (
              <div
                key={job.id}
                onClick={() => setSelectedJob(job)}
                className="rounded-xl border border-border/80 bg-card p-4 space-y-2"
              >
                <div className="flex items-center justify-between">
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold ${getScoreBadgeClass(
                      job.match_score
                    )}`}
                  >
                    <Sparkles className="h-3 w-3" />
                    {job.match_score}%
                  </span>
                  <div onClick={(e) => e.stopPropagation()}>
                    <select
                      value={job.status}
                      onChange={(e) => handleStatusChange(job, e.target.value as JobStatus)}
                      className="rounded-md border border-input bg-surface text-foreground px-2 py-1 text-xs"
                    >
                      {JOB_STATUS_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <div>
                  <p className="font-semibold text-sm">{job.title}</p>
                  <p className="text-xs text-muted-foreground">{job.company}</p>
                </div>
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3 w-3" /> {job.location || "Israel"}
                  </span>
                  <span>{formatDistanceToNow(new Date(job.found_at), { addSuffix: true })}</span>
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      <AddJobModal
        open={addModalOpen}
        onClose={() => setAddModalOpen(false)}
        onCreated={(created) => setJobs((prev) => [created, ...prev])}
      />

      <JobDetailDrawer
        job={selectedJob}
        onClose={() => setSelectedJob(null)}
        onUpdated={(updated) =>
          setJobs((prev) => prev.map((j) => (j.id === updated.id ? updated : j)))
        }
        onDeleted={(deletedId) =>
          setJobs((prev) => prev.filter((j) => j.id !== deletedId))
        }
      />
    </div>
  );
}
