"use client";

import { useEffect, useState } from "react";
import { format } from "date-fns";
import {
  X,
  ExternalLink,
  Save,
  Trash2,
  FileText,
  Calendar,
  Clock,
  CheckCircle2,
  Sparkles,
  Download,
  Loader2,
} from "lucide-react";
import { toast } from "sonner";
import { deleteJob, updateJobDetails } from "@/lib/api/jobs";
import { generateResumeForJob } from "@/lib/api/resumes";
import { EmailComposer } from "@/components/jobs/email-composer";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import { JOB_STATUS_OPTIONS, type JobStatus, type JobWithDetails } from "@/lib/types";

interface AiMatchData {
  score?: number;
  matchedSkills?: string[];
  missingSkills?: string[];
  reasoning?: string;
}

interface JobDetailDrawerProps {
  job: JobWithDetails | null;
  onClose: () => void;
  onUpdated: (job: JobWithDetails) => void;
  onDeleted: (jobId: string) => void;
}

export function JobDetailDrawer({
  job,
  onClose,
  onUpdated,
  onDeleted,
}: JobDetailDrawerProps) {
  const [title, setTitle] = useState("");
  const [company, setCompany] = useState("");
  const [location, setLocation] = useState("");
  const [matchScore, setMatchScore] = useState(0);
  const [status, setStatus] = useState<JobStatus>("new");
  const [sourceUrl, setSourceUrl] = useState("");
  const [description, setDescription] = useState("");
  const [notes, setNotes] = useState("");
  const [followUpDate, setFollowUpDate] = useState("");
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [latestResumeId, setLatestResumeId] = useState<string | null>(null);
  const [generatingResume, setGeneratingResume] = useState(false);

  useEffect(() => {
    if (!job) return;
    setTitle(job.title);
    setCompany(job.company);
    setLocation(job.location);
    setMatchScore(job.match_score);
    setStatus(job.status);
    setSourceUrl(job.source_url);
    setDescription(job.description);
    setNotes(job.notes);
    setFollowUpDate(job.follow_up_date ? job.follow_up_date.slice(0, 10) : "");
    setConfirmDelete(false);
    setLatestResumeId(null);

    if (isSupabaseConfigured()) {
      const supabase = createClient();
      supabase
        .from("resumes")
        .select("id")
        .eq("job_id", job.id)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle()
        .then(({ data }) => {
          if (data?.id) setLatestResumeId(data.id);
        });
    }
  }, [job]);

  useEffect(() => {
    if (!job) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [job, onClose]);

  if (!job) return null;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !company.trim()) {
      toast.error("Title and company are required.");
      return;
    }

    setSaving(true);
    try {
      const updated = await updateJobDetails(job, {
        title,
        company,
        location,
        match_score: matchScore,
        status,
        source_url: sourceUrl,
        description,
        notes,
        follow_up_date: followUpDate ? new Date(`${followUpDate}T09:00:00Z`).toISOString() : null,
      });
      toast.success("Changes saved");
      onUpdated(updated);
      onClose();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to save changes.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!confirmDelete) {
      setConfirmDelete(true);
      return;
    }

    setDeleting(true);
    try {
      await deleteJob(job.id);
      toast.success(`Dismissed ${job.title} — won't reappear in scans`);
      onDeleted(job.id);
      onClose();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to delete job.");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/75 backdrop-blur-sm"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="job-drawer-title"
    >
      <div
        className="w-full max-w-xl bg-card h-full shadow-2xl border-l border-border flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-border/80 px-5 py-4">
          <div className="min-w-0">
            <h2 id="job-drawer-title" className="text-lg font-semibold truncate">
              {job.title}
            </h2>
            <p className="text-xs text-muted-foreground">
              {job.company} · Source: {job.source_name || "Manual"}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close drawer"
            className="rounded-lg p-1.5 hover:bg-accent"
          >
            <X className="h-5 w-5 text-muted-foreground" />
          </button>
        </div>

        <form onSubmit={handleSave} className="flex-1 overflow-y-auto p-5 space-y-4">
          {/* Metadata strip */}
          <div className="flex flex-wrap items-center gap-3 rounded-lg border border-border/70 bg-surface px-3 py-2.5 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1">
              <Clock className="h-3.5 w-3.5" />
              Found {format(new Date(job.found_at), "MMM d, yyyy")}
            </span>
            {job.applied_at && (
              <span className="inline-flex items-center gap-1 text-purple-400 font-medium">
                <Calendar className="h-3.5 w-3.5" />
                Applied {format(new Date(job.applied_at), "MMM d, yyyy")}
              </span>
            )}
            <div className="flex flex-wrap items-center gap-2 w-full pt-1">
              {job.has_resume || latestResumeId ? (
                <span className="inline-flex items-center gap-1 font-medium text-emerald-400">
                  <CheckCircle2 className="h-3.5 w-3.5" /> Tailored resume ready
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-muted-foreground">
                  <FileText className="h-3.5 w-3.5" /> No tailored resume yet
                </span>
              )}

              <div className="ml-auto flex items-center gap-2">
                {latestResumeId && (
                  <a
                    href={`/api/resumes/${latestResumeId}/pdf`}
                    className="inline-flex items-center gap-1 rounded-md border border-border bg-card px-2.5 py-1 text-xs font-medium text-foreground hover:bg-accent"
                  >
                    <Download className="h-3 w-3" />
                    Download PDF
                  </a>
                )}
                <button
                  type="button"
                  disabled={generatingResume}
                  onClick={async () => {
                    setGeneratingResume(true);
                    try {
                      const created = await generateResumeForJob(job.id);
                      setLatestResumeId(created.id);
                      onUpdated({ ...job, has_resume: true });
                      toast.success("Tailored resume PDF generated");
                    } catch (err) {
                      toast.error(
                        err instanceof Error ? err.message : "Failed to generate resume."
                      );
                    } finally {
                      setGeneratingResume(false);
                    }
                  }}
                  className="inline-flex items-center gap-1 rounded-md bg-primary px-2.5 py-1 text-xs font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
                >
                  {generatingResume ? (
                    <Loader2 className="h-3 w-3 animate-spin" />
                  ) : (
                    <Sparkles className="h-3 w-3" />
                  )}
                  {generatingResume
                    ? "Tailoring..."
                    : job.has_resume || latestResumeId
                      ? "Regenerate Resume"
                      : "Generate Tailored Resume"}
                </button>
              </div>
            </div>
          </div>

          {(() => {
            const aiMatch = job.raw_data?.ai_match as AiMatchData | undefined;
            if (!aiMatch || (!aiMatch.reasoning && !aiMatch.matchedSkills?.length && !aiMatch.missingSkills?.length)) {
              return null;
            }
            return (
              <div className="rounded-lg border border-blue-500/25 bg-blue-500/10 p-3.5 space-y-2.5">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-blue-400">
                  <Sparkles className="h-3.5 w-3.5" />
                  AI Match Breakdown
                </div>
                {aiMatch.reasoning && (
                  <p className="text-xs text-foreground/90 leading-relaxed">{aiMatch.reasoning}</p>
                )}
                {aiMatch.matchedSkills && aiMatch.matchedSkills.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {aiMatch.matchedSkills.map((skill) => (
                      <span
                        key={skill}
                        className="rounded-full bg-emerald-500/15 text-emerald-300 ring-1 ring-inset ring-emerald-500/25 px-2 py-0.5 text-[11px] font-medium"
                      >
                        + {skill}
                      </span>
                    ))}
                  </div>
                )}
                {aiMatch.missingSkills && aiMatch.missingSkills.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {aiMatch.missingSkills.map((skill) => (
                      <span
                        key={skill}
                        className="rounded-full bg-amber-500/15 text-amber-300 ring-1 ring-inset ring-amber-500/25 px-2 py-0.5 text-[11px] font-medium"
                      >
                        - {skill}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            );
          })()}

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">
                Job Title *
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full rounded-lg border border-input bg-surface text-foreground px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">
                Company *
              </label>
              <input
                type="text"
                required
                value={company}
                onChange={(e) => setCompany(e.target.value)}
                className="w-full rounded-lg border border-input bg-surface text-foreground px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">
                Location
              </label>
              <input
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                className="w-full rounded-lg border border-input bg-surface text-foreground px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">
                Stage
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as JobStatus)}
                className="w-full rounded-lg border border-input bg-surface text-foreground px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
              >
                {JOB_STATUS_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">
                Match Score ({matchScore}%)
              </label>
              <input
                type="range"
                min={0}
                max={100}
                value={matchScore}
                onChange={(e) => setMatchScore(Number(e.target.value))}
                className="w-full accent-primary mt-2"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">
                Follow-up Reminder Date
              </label>
              <input
                type="date"
                value={followUpDate}
                onChange={(e) => setFollowUpDate(e.target.value)}
                className="w-full rounded-lg border border-input bg-surface text-foreground px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-muted-foreground mb-1">
              Job Posting URL
            </label>
            <div className="flex gap-2">
              <input
                type="url"
                value={sourceUrl}
                onChange={(e) => setSourceUrl(e.target.value)}
                placeholder="https://..."
                className="flex-1 rounded-lg border border-input bg-surface text-foreground px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
              />
              {sourceUrl && (
                <a
                  href={sourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded-lg border border-border bg-surface px-3 py-2 text-sm hover:bg-accent"
                  title="Open posting"
                >
                  <ExternalLink className="h-4 w-4" />
                </a>
              )}
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-muted-foreground mb-1">
              Application Notes
            </label>
            <textarea
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Recruiter name, interview topics, referral contact, salary expectations..."
              className="w-full rounded-lg border border-input bg-surface text-foreground px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-muted-foreground mb-1">
              Job Description
            </label>
            <textarea
              rows={5}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Job requirements and details..."
              className="w-full rounded-lg border border-input bg-surface text-foreground px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
            />
          </div>

          <EmailComposer job={job} />

          <div className="flex items-center justify-between pt-3 border-t">
            <button
              type="button"
              onClick={handleDelete}
              disabled={deleting}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                confirmDelete
                  ? "bg-destructive text-destructive-foreground hover:bg-destructive/90"
                  : "text-destructive hover:bg-destructive/10"
              }`}
            >
              <Trash2 className="h-4 w-4" />
              {deleting ? "Deleting..." : confirmDelete ? "Confirm Delete" : "Delete"}
            </button>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg border px-4 py-2 text-sm font-medium hover:bg-accent"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
              >
                <Save className="h-4 w-4" />
                {saving ? "Saving..." : "Save Changes"}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
