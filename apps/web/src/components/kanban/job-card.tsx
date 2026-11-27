"use client";

import Link from "next/link";
import { useState } from "react";
import { format, formatDistanceToNow } from "date-fns";
import {
  MapPin,
  ExternalLink,
  FileText,
  ChevronRight,
  Sparkles,
  MoreHorizontal,
  Check,
  StickyNote,
  Calendar,
  Loader2,
} from "lucide-react";
import { toast } from "sonner";
import { generateResumeForJob } from "@/lib/api/resumes";
import type { JobStatus, JobWithDetails } from "@/lib/types";

interface JobCardProps {
  job: JobWithDetails;
  onMoveJob: (jobId: string, newStatus: JobStatus) => void;
  onSelectJob: (job: JobWithDetails) => void;
  onResumeGenerated?: (jobId: string) => void;
}

function getScoreColor(score: number): string {
  if (score >= 85) return "bg-emerald-500/15 text-emerald-300 ring-1 ring-inset ring-emerald-500/25";
  if (score >= 70) return "bg-blue-500/15 text-blue-300 ring-1 ring-inset ring-blue-500/25";
  if (score >= 50) return "bg-amber-500/15 text-amber-300 ring-1 ring-inset ring-amber-500/25";
  return "bg-rose-500/15 text-rose-300 ring-1 ring-inset ring-rose-500/25";
}

const statusOrder: JobStatus[] = ["new", "reviewing", "applied", "interview", "offer", "rejected"];

export function JobCardComponent({
  job,
  onMoveJob,
  onSelectJob,
  onResumeGenerated,
}: JobCardProps) {
  const [showActions, setShowActions] = useState(false);
  const [generatingResume, setGeneratingResume] = useState(false);
  const currentIndex = statusOrder.indexOf(job.status);
  const nextStatus = currentIndex < statusOrder.length - 2 ? statusOrder[currentIndex + 1] : null;

  const handleGenerateResume = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (generatingResume) return;
    setGeneratingResume(true);
    try {
      await generateResumeForJob(job.id);
      toast.success(`Tailored resume ready for ${job.company}`);
      onResumeGenerated?.(job.id);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to generate resume.");
    } finally {
      setGeneratingResume(false);
    }
  };

  return (
    <div
      draggable
      onDragStart={(e) => {
        e.dataTransfer.setData("text/plain", job.id);
        e.dataTransfer.effectAllowed = "move";
      }}
      onClick={() => onSelectJob(job)}
      className="rounded-lg border border-border/80 bg-card p-3 transition-all hover:border-blue-500/40 hover:bg-accent/40 cursor-pointer group active:opacity-75"
    >
      <div className="flex items-start justify-between mb-2">
        <div className="flex items-center gap-1.5">
          <span
            className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold ${getScoreColor(
              job.match_score
            )}`}
          >
            <Sparkles className="h-3 w-3" />
            {job.match_score}%
          </span>
          {job.notes && (
            <span title="Has notes" className="text-amber-500">
              <StickyNote className="h-3.5 w-3.5" />
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setShowActions((prev) => !prev);
          }}
          aria-label="More actions"
          className="opacity-70 group-hover:opacity-100 p-1 rounded hover:bg-accent transition-all"
        >
          <MoreHorizontal className="h-4 w-4 text-muted-foreground" />
        </button>
      </div>

      <h4 className="font-semibold text-sm leading-tight">{job.title}</h4>
      <p className="text-sm text-muted-foreground mt-0.5">{job.company}</p>

      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-2 text-xs text-muted-foreground">
        {job.location && (
          <span className="inline-flex items-center gap-1">
            <MapPin className="h-3 w-3" />
            {job.location}
          </span>
        )}
        {job.follow_up_date && (
          <span className="inline-flex items-center gap-1 text-blue-400 font-medium">
            <Calendar className="h-3 w-3" />
            {format(new Date(job.follow_up_date), "MMM d")}
          </span>
        )}
      </div>

      <div className="flex items-center justify-between mt-3 pt-2 border-t border-border/70">
        <span className="text-xs text-muted-foreground">
          {formatDistanceToNow(new Date(job.found_at), { addSuffix: true })}
        </span>
        <div className="flex items-center gap-1">
          {!job.has_resume ? (
            <button
              type="button"
              onClick={handleGenerateResume}
              disabled={generatingResume}
              className="flex items-center gap-1 text-xs text-blue-400 hover:text-blue-300 font-medium disabled:opacity-50"
              title="Generate tailored resume"
            >
              {generatingResume ? (
                <Loader2 className="h-3 w-3 animate-spin" />
              ) : (
                <FileText className="h-3 w-3" />
              )}
              {generatingResume ? "Tailoring..." : "Resume"}
            </button>
          ) : (
            <Link
              href="/resumes"
              onClick={(e) => e.stopPropagation()}
              className="flex items-center gap-0.5 text-xs text-emerald-400 font-medium hover:underline"
              title="Open in Resume Vault"
            >
              <FileText className="h-3 w-3" />
              <Check className="h-3 w-3" />
            </Link>
          )}
          {job.source_url && (
            <a
              href={job.source_url}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => e.stopPropagation()}
              aria-label={`Open ${job.title} posting`}
              className="p-1 rounded hover:bg-accent"
            >
              <ExternalLink className="h-3 w-3 text-muted-foreground" />
            </a>
          )}
          {nextStatus && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onMoveJob(job.id, nextStatus);
              }}
              className="flex items-center gap-0.5 text-xs text-blue-400 hover:text-blue-300 font-medium ml-1"
              title={`Move to ${nextStatus}`}
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {showActions && (
        <div
          className="mt-2 pt-2 border-t space-y-1"
          onClick={(e) => e.stopPropagation()}
        >
          {statusOrder
            .filter((s) => s !== job.status)
            .map((status) => (
              <button
                key={status}
                type="button"
                onClick={() => {
                  onMoveJob(job.id, status);
                  setShowActions(false);
                }}
                className="block w-full text-left text-xs px-2 py-1 rounded hover:bg-accent capitalize"
              >
                Move to {status}
              </button>
            ))}
        </div>
      )}
    </div>
  );
}
