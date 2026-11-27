"use client";

import { useMemo, useState } from "react";
import { toast } from "sonner";
import { KanbanBoard } from "@/components/kanban/kanban-board";
import { StatsBar } from "@/components/dashboard/stats-bar";
import type { DashboardJobCard, JobStatus } from "@/lib/types";

const demoJobs: DashboardJobCard[] = [
  {
    id: "1",
    title: "System Engineer",
    company: "SolarEdge",
    location: "Herzliya",
    matchScore: 92,
    status: "new",
    sourceUrl: "https://www.solaredge.com/en/company/careers",
    foundAt: new Date().toISOString(),
    hasResume: false,
  },
  {
    id: "2",
    title: "RF Systems Engineer",
    company: "Qualcomm",
    location: "Raanana",
    matchScore: 87,
    status: "new",
    sourceUrl: "https://www.qualcomm.com/company/careers",
    foundAt: new Date().toISOString(),
    hasResume: false,
  },
  {
    id: "3",
    title: "Embedded Systems Engineer",
    company: "Intel",
    location: "Petah Tikva",
    matchScore: 78,
    status: "reviewing",
    sourceUrl: "https://jobs.intel.com",
    foundAt: new Date().toISOString(),
    hasResume: true,
  },
  {
    id: "4",
    title: "Board Design Engineer",
    company: "Elbit Systems",
    location: "Netanya",
    matchScore: 85,
    status: "applied",
    sourceUrl: "https://elbitsystems.com/careers/",
    foundAt: new Date().toISOString(),
    hasResume: true,
  },
];

export function DashboardClient() {
  const [jobs, setJobs] = useState<DashboardJobCard[]>(demoJobs);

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
      initial[job.status] += 1;
    }
    return initial;
  }, [jobs]);

  const moveJob = (jobId: string, newStatus: JobStatus) => {
    const target = jobs.find((j) => j.id === jobId);
    setJobs((prev) =>
      prev.map((job) => (job.id === jobId ? { ...job, status: newStatus } : job))
    );
    if (target) {
      toast.success(`Moved ${target.title} (${target.company}) to ${newStatus}`);
    }
  };

  return (
    <div className="container mx-auto px-4 py-6 h-full flex flex-col">
      <StatsBar counts={counts} />
      <div className="flex-1 mt-6 overflow-hidden">
        <KanbanBoard jobs={jobs} onMoveJob={moveJob} />
      </div>
    </div>
  );
}
