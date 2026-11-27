"use client";

import { KanbanColumn } from "./kanban-column";
import type { JobStatus, JobWithDetails } from "@/lib/types";

interface KanbanBoardProps {
  jobs: JobWithDetails[];
  visibleStatus: JobStatus | "all";
  onMoveJob: (jobId: string, newStatus: JobStatus) => void;
  onSelectJob: (job: JobWithDetails) => void;
  onResumeGenerated?: (jobId: string) => void;
}

const columns: { id: JobStatus; title: string; color: string; dotColor: string }[] = [
  { id: "new", title: "New Matches", color: "border-t-blue-500/80", dotColor: "bg-blue-400" },
  { id: "reviewing", title: "Reviewing", color: "border-t-amber-500/80", dotColor: "bg-amber-400" },
  { id: "applied", title: "Applied", color: "border-t-violet-500/80", dotColor: "bg-violet-400" },
  { id: "interview", title: "Interview", color: "border-t-cyan-500/80", dotColor: "bg-cyan-400" },
  { id: "offer", title: "Offer", color: "border-t-emerald-500/80", dotColor: "bg-emerald-400" },
  { id: "rejected", title: "Rejected", color: "border-t-rose-500/80", dotColor: "bg-rose-400" },
];

export function KanbanBoard({
  jobs,
  visibleStatus,
  onMoveJob,
  onSelectJob,
  onResumeGenerated,
}: KanbanBoardProps) {
  const activeColumns =
    visibleStatus === "all"
      ? columns
      : columns.filter((col) => col.id === visibleStatus);

  return (
    <div className="flex gap-4 h-full overflow-x-auto pb-4 snap-x snap-mandatory md:snap-none">
      {activeColumns.map((column) => (
        <KanbanColumn
          key={column.id}
          id={column.id}
          title={column.title}
          color={column.color}
          dotColor={column.dotColor}
          jobs={jobs.filter((j) => j.status === column.id)}
          onMoveJob={onMoveJob}
          onSelectJob={onSelectJob}
          onResumeGenerated={onResumeGenerated}
        />
      ))}
    </div>
  );
}
