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
  { key: "new", label: "New Matches", icon: Eye, color: "text-blue-500", bg: "bg-blue-50" },
  { key: "reviewing", label: "Reviewing", icon: Briefcase, color: "text-amber-500", bg: "bg-amber-50" },
  { key: "applied", label: "Applied", icon: Send, color: "text-purple-500", bg: "bg-purple-50" },
  { key: "interview", label: "Interviews", icon: Calendar, color: "text-cyan-500", bg: "bg-cyan-50" },
  { key: "offer", label: "Offers", icon: Trophy, color: "text-emerald-500", bg: "bg-emerald-50" },
  { key: "rejected", label: "Rejected", icon: XCircle, color: "text-red-500", bg: "bg-red-50" },
];

export function StatsBar({ counts }: StatsBarProps) {
  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-3">
      {statConfig.map((stat) => (
        <div
          key={stat.key}
          className="flex items-center gap-3 rounded-xl border bg-card p-3 shadow-sm"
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
