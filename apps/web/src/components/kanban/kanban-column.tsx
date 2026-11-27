"use client";

import { useState } from "react";
import type { JobStatus, JobWithDetails } from "@/lib/types";
import { JobCardComponent } from "./job-card";
import { cn } from "@/lib/utils";

interface KanbanColumnProps {
  id: JobStatus;
  title: string;
  color: string;
  dotColor?: string;
  jobs: JobWithDetails[];
  onMoveJob: (jobId: string, newStatus: JobStatus) => void;
  onSelectJob: (job: JobWithDetails) => void;
  onResumeGenerated?: (jobId: string) => void;
}

export function KanbanColumn({
  id,
  title,
  color,
  dotColor = "bg-primary",
  jobs,
  onMoveJob,
  onSelectJob,
  onResumeGenerated,
}: KanbanColumnProps) {
  const [isDragOver, setIsDragOver] = useState(false);

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        e.dataTransfer.dropEffect = "move";
        if (!isDragOver) setIsDragOver(true);
      }}
      onDragLeave={() => setIsDragOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setIsDragOver(false);
        const jobId = e.dataTransfer.getData("text/plain");
        if (jobId) {
          onMoveJob(jobId, id);
        }
      }}
      className={cn(
        "snap-start flex-shrink-0 w-[85vw] sm:w-72 md:w-80 flex flex-col rounded-xl border border-border/80 border-t-2 bg-surface transition-colors",
        color,
        isDragOver && "ring-2 ring-primary/60 bg-primary/10"
      )}
    >
      <div className="flex items-center justify-between p-3 border-b border-border/70">
        <div className="flex items-center gap-2">
          <span className={cn("h-2 w-2 rounded-full", dotColor)} />
          <h3 className="font-semibold text-sm">{title}</h3>
          <span className="rounded-full border border-border/60 bg-card/80 px-2 py-0.5 text-xs font-medium text-muted-foreground">
            {jobs.length}
          </span>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-2 space-y-2">
        {jobs.length === 0 ? (
          <div className="flex items-center justify-center h-24 text-sm text-muted-foreground">
            {isDragOver ? "Drop here" : "No jobs yet"}
          </div>
        ) : (
          jobs.map((job) => (
            <JobCardComponent
              key={job.id}
              job={job}
              onMoveJob={onMoveJob}
              onSelectJob={onSelectJob}
              onResumeGenerated={onResumeGenerated}
            />
          ))
        )}
      </div>
    </div>
  );
}
