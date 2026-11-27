"use client";

import type { DashboardJobCard, JobStatus } from "@/lib/types";
import { JobCardComponent } from "./job-card";

interface KanbanColumnProps {
  title: string;
  color: string;
  jobs: DashboardJobCard[];
  onMoveJob: (jobId: string, newStatus: JobStatus) => void;
}

export function KanbanColumn({ title, color, jobs, onMoveJob }: KanbanColumnProps) {
  return (
    <div
      className={`flex-shrink-0 w-72 md:w-80 flex flex-col rounded-xl border border-t-4 ${color} bg-muted/30`}
    >
      <div className="flex items-center justify-between p-3 border-b">
        <div className="flex items-center gap-2">
          <h3 className="font-semibold text-sm">{title}</h3>
          <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground">
            {jobs.length}
          </span>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-2 space-y-2">
        {jobs.length === 0 ? (
          <div className="flex items-center justify-center h-24 text-sm text-muted-foreground">
            No jobs yet
          </div>
        ) : (
          jobs.map((job) => (
            <JobCardComponent key={job.id} job={job} onMoveJob={onMoveJob} />
          ))
        )}
      </div>
    </div>
  );
}
