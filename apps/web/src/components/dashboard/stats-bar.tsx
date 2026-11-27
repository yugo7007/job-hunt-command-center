import { Briefcase, Eye, Send, Calendar, Trophy, XCircle } from "lucide-react";
import type { JobStatus } from "@/lib/types";

interface StatsBarProps {
  counts: Record<JobStatus, number>;
}

const statConfig: {
  key: JobStatus;
  label: string;
  icon: typeof Eye;
  color: string;
  bg: string;
}[] = [
  { key: "new", label: "New Matches", icon: Eye, color: "text-blue-400", bg: "bg-blue-500/12 ring-1 ring-inset ring-blue-500/20" },
  { key: "reviewing", label: "Reviewing", icon: Briefcase, color: "text-amber-400", bg: "bg-amber-500/12 ring-1 ring-inset ring-amber-500/20" },
  { key: "applied", label: "Applied", icon: Send, color: "text-purple-400", bg: "bg-purple-500/12 ring-1 ring-inset ring-purple-500/20" },
  { key: "interview", label: "Interviews", icon: Calendar, color: "text-cyan-400", bg: "bg-cyan-500/12 ring-1 ring-inset ring-cyan-500/20" },
  { key: "offer", label: "Offers", icon: Trophy, color: "text-emerald-400", bg: "bg-emerald-500/12 ring-1 ring-inset ring-emerald-500/20" },
  { key: "rejected", label: "Rejected", icon: XCircle, color: "text-rose-400", bg: "bg-rose-500/12 ring-1 ring-inset ring-rose-500/20" },
];

export function StatsBar({ counts }: StatsBarProps) {
  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-3">
      {statConfig.map((stat) => (
        <div
          key={stat.key}
          className="flex items-center gap-3 rounded-xl border border-border/80 bg-card p-3 transition-colors hover:border-border"
        >
          <div className={`rounded-lg p-2 ${stat.bg}`}>
            <stat.icon className={`h-4 w-4 ${stat.color}`} />
          </div>
          <div>
            <p className="text-2xl font-bold leading-none">{counts[stat.key] ?? 0}</p>
            <p className="text-xs text-muted-foreground mt-1">{stat.label}</p>
          </div>
        </div>
      ))}
    </div>
  );
}
