"use client";

import { KanbanColumn } from "./kanban-column";
import type { DashboardJobCard, JobStatus } from "@/lib/types";

interface KanbanBoardProps {
  jobs: DashboardJobCard[];
  onMoveJob: (jobId: string, newStatus: JobStatus) => void;
}

const columns: { id: JobStatus; title: string; color: string }[] = [
  { id: "new", title: "New Matches", color: "border-t-blue-500" },
  { id: "reviewing", title: "Reviewing", color: "border-t-amber-500" },
  { id: "applied", title: "Applied", color: "border-t-purple-500" },
  { id: "interview", title: "Interview", color: "border-t-cyan-500" },
  { id: "offer", title: "Offer", color: "border-t-emerald-500" },
  { id: "rejected", title: "Rejected", color: "border-t-red-500" },
];

export function KanbanBoard({ jobs, onMoveJob }: KanbanBoardProps) {
  return (
    <div className="flex gap-4 h-full overflow-x-auto pb-4">
      {columns.map((column) => (
        <KanbanColumn
          key={column.id}
          title={column.title}
          color={column.color}
          jobs={jobs.filter((j) => j.status === column.id)}
          onMoveJob={onMoveJob}
        />
      ))}
    </div>
  );
}
