"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Plus, RefreshCw, Search, AlertCircle, Clock } from "lucide-react";
import { toast } from "sonner";
import { KanbanBoard } from "@/components/kanban/kanban-board";
import { StatsBar } from "@/components/dashboard/stats-bar";
import { AddJobModal } from "@/components/jobs/add-job-modal";
import { JobDetailDrawer } from "@/components/jobs/job-detail-drawer";
import { fetchJobsWithDetails, updateJobStatus } from "@/lib/api/jobs";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import { JOB_STATUS_OPTIONS, type JobStatus, type JobWithDetails } from "@/lib/types";
import { cn } from "@/lib/utils";

export function DashboardClient() {
  const [jobs, setJobs] = useState<JobWithDetails[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [minScore, setMinScore] = useState<number>(0);
  const [mobileStage, setMobileStage] = useState<JobStatus | "all">("all");
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [selectedJob, setSelectedJob] = useState<JobWithDetails | null>(null);

  const loadJobs = useCallback(async () => {
    setError(null);
    try {
      const rows = await fetchJobsWithDetails();
      setJobs(rows);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to load jobs.";
      setError(message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadJobs();

    if (!isSupabaseConfigured()) return;
    const supabase = createClient();
    const channel = supabase
      .channel("dashboard-jobs")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "jobs" },
        () => {
          loadJobs();
        }
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "applications" },
        () => {
          loadJobs();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [loadJobs]);

  const counts = useMemo(() => {
    const initial: Record<JobStatus, number> = {
      new: 0,
      reviewing: 0,
      applied: 0,
      interview: 0,
      offer: 0,
      rejected: 0,
    };
    for (const job of jobs) {
      if (job.status in initial) {
        initial[job.status] += 1;
      }
    }
    return initial;
  }, [jobs]);

  const filteredJobs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return jobs.filter((job) => {
      if (job.match_score < minScore) return false;
      if (!q) return true;
      return (
        job.title.toLowerCase().includes(q) ||
        job.company.toLowerCase().includes(q) ||
        job.location.toLowerCase().includes(q)
      );
    });
  }, [jobs, searchQuery, minScore]);

  const dueFollowUps = useMemo(() => {
    const endOfToday = new Date();
    endOfToday.setHours(23, 59, 59, 999);
    const cutoff = endOfToday.getTime();
    return jobs.filter(
      (j) =>
        (j.status === "applied" || j.status === "interview") &&
        j.follow_up_date &&
        new Date(j.follow_up_date).getTime() <= cutoff
    );
  }, [jobs]);

  const moveJob = async (jobId: string, newStatus: JobStatus) => {
    const target = jobs.find((j) => j.id === jobId);
    if (!target || target.status === newStatus) return;

    const previousJobs = jobs;
    setJobs((prev) =>
      prev.map((job) => (job.id === jobId ? { ...job, status: newStatus } : job))
    );

    try {
      await updateJobStatus(target, newStatus);
      toast.success(`Moved ${target.title} (${target.company}) to ${newStatus}`);
    } catch (err) {
      setJobs(previousJobs);
      toast.error(err instanceof Error ? err.message : "Failed to move job.");
    }
  };

  return (
    <div className="container mx-auto px-4 py-5 h-full flex flex-col">
      <StatsBar counts={counts} />

      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 mt-5">
        <div className="flex flex-1 min-w-[220px] items-center gap-2">
          <div className="relative flex-1 max-w-xs">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search title, company, city..."
              className="w-full rounded-lg border border-input bg-surface text-foreground pl-9 pr-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
            />
          </div>

          <select
            value={minScore}
            onChange={(e) => setMinScore(Number(e.target.value))}
            aria-label="Minimum match score"
            className="rounded-lg border border-input bg-surface text-foreground px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
          >
            <option value={0}>All scores</option>
            <option value={70}>70%+ match</option>
            <option value={80}>80%+ match</option>
            <option value={85}>85%+ hot</option>
          </select>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => loadJobs()}
            aria-label="Refresh jobs"
            className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-2 text-sm font-medium hover:bg-accent"
          >
            <RefreshCw className={cn("h-4 w-4", loading && "animate-spin")} />
            <span className="hidden sm:inline">Refresh</span>
          </button>
          <button
            type="button"
            onClick={() => setAddModalOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3.5 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90"
          >
            <Plus className="h-4 w-4" />
            Add Job
          </button>
        </div>
      </div>

      {/* Mobile Stage Quick-Jump Pills */}
      <div className="flex md:hidden items-center gap-1.5 mt-3 overflow-x-auto pb-1">
        <button
          type="button"
          onClick={() => setMobileStage("all")}
          className={cn(
            "rounded-full px-3 py-1 text-xs font-medium whitespace-nowrap border",
            mobileStage === "all"
              ? "bg-primary text-primary-foreground border-primary"
              : "bg-card text-muted-foreground"
          )}
        >
          All ({filteredJobs.length})
        </button>
        {JOB_STATUS_OPTIONS.map((opt) => (
          <button
            key={opt.value}
            type="button"
            onClick={() => setMobileStage(opt.value)}
            className={cn(
              "rounded-full px-3 py-1 text-xs font-medium whitespace-nowrap border",
              mobileStage === opt.value
                ? "bg-primary text-primary-foreground border-primary"
                : "bg-card text-muted-foreground"
            )}
          >
            {opt.label} ({counts[opt.value]})
          </button>
        ))}
      </div>

      {/* Error State */}
      {error && (
        <div className="mt-4 flex items-center justify-between rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 flex-shrink-0" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={() => loadJobs()}
            className="rounded-md bg-background px-3 py-1 text-xs font-medium text-foreground border hover:bg-accent"
          >
            Retry
          </button>
        </div>
      )}

      {/* Follow-up Reminders Banner */}
      {dueFollowUps.length > 0 && (
        <div className="mt-3 flex flex-wrap items-center gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-200">
          <span className="inline-flex items-center gap-1.5 font-semibold">
            <Clock className="h-3.5 w-3.5 text-amber-400" />
            {dueFollowUps.length} Follow-up{dueFollowUps.length > 1 ? "s" : ""} Due:
          </span>
          {dueFollowUps.map((job) => (
            <button
              key={job.id}
              type="button"
              onClick={() => setSelectedJob(job)}
              className="rounded-full border border-amber-500/30 bg-card px-2.5 py-0.5 font-medium text-amber-200 hover:bg-amber-500/20 transition-colors"
            >
              {job.title} @ {job.company}
            </button>
          ))}
        </div>
      )}

      {/* Board */}
      <div className="flex-1 mt-4 overflow-hidden">
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4 h-64">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="rounded-xl border border-border/80 bg-surface animate-pulse p-4" />
            ))}
          </div>
        ) : (
          <KanbanBoard
            jobs={filteredJobs}
            visibleStatus={mobileStage}
            onMoveJob={moveJob}
            onSelectJob={(job) => setSelectedJob(job)}
            onResumeGenerated={(jobId) =>
              setJobs((prev) =>
                prev.map((j) => (j.id === jobId ? { ...j, has_resume: true } : j))
              )
            }
          />
        )}
      </div>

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
