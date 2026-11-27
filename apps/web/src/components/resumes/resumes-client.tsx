"use client";

import { useCallback, useEffect, useState } from "react";
import { formatDistanceToNow } from "date-fns";
import {
  FileText,
  Sparkles,
  Download,
  Eye,
  Trash2,
  X,
  AlertCircle,
  Loader2,
  MapPin,
  Upload,
  BookOpen,
} from "lucide-react";
import { toast } from "sonner";
import { fetchJobsWithDetails } from "@/lib/api/jobs";
import {
  deleteResume,
  fetchResumesWithJobs,
  generateResumeForJob,
  type ResumeWithJob,
} from "@/lib/api/resumes";
import type { JobWithDetails } from "@/lib/types";

interface KnowledgeBaseItem {
  name: string;
  path: string;
  label: string;
  charCount: number;
  uploadedAt: string;
}

export function ResumesClient() {
  const [resumes, setResumes] = useState<ResumeWithJob[]>([]);
  const [jobs, setJobs] = useState<JobWithDetails[]>([]);
  const [kbItems, setKbItems] = useState<KnowledgeBaseItem[]>([]);
  const [selectedJobId, setSelectedJobId] = useState("");
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [uploadingKb, setUploadingKb] = useState(false);
  const [kbLabel, setKbLabel] = useState("");
  const [kbFile, setKbFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [previewResume, setPreviewResume] = useState<ResumeWithJob | null>(null);

  const loadData = useCallback(async () => {
    setError(null);
    try {
      const [resumeRows, jobRows, kbRes] = await Promise.all([
        fetchResumesWithJobs(),
        fetchJobsWithDetails(),
        fetch("/api/resumes/knowledge-base").then((r) => (r.ok ? r.json() : { items: [] })),
      ]);
      setResumes(resumeRows);
      setJobs(jobRows);
      setKbItems((kbRes as { items?: KnowledgeBaseItem[] }).items ?? []);
      if (jobRows.length > 0 && !selectedJobId) {
        const sorted = [...jobRows].sort((a, b) => b.match_score - a.match_score);
        setSelectedJobId(sorted[0].id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load resumes.");
    } finally {
      setLoading(false);
    }
  }, [selectedJobId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleGenerate = async () => {
    if (!selectedJobId) {
      toast.error("Select a job first.");
      return;
    }

    setGenerating(true);
    try {
      const created = await generateResumeForJob(selectedJobId);
      setResumes((prev) => [created, ...prev]);
      toast.success(
        `Tailored resume generated for ${created.job?.title || "role"} (${created.job?.company || ""})`
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to generate resume.");
    } finally {
      setGenerating(false);
    }
  };

  const handleDelete = async (resume: ResumeWithJob) => {
    const prev = resumes;
    setResumes((items) => items.filter((r) => r.id !== resume.id));
    try {
      await deleteResume(resume.id);
      toast.success("Deleted tailored resume");
    } catch (err) {
      setResumes(prev);
      toast.error(err instanceof Error ? err.message : "Failed to delete resume.");
    }
  };

  const handleKbUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!kbFile) {
      toast.error("Choose a .docx, .txt, or .json resume file first.");
      return;
    }

    setUploadingKb(true);
    try {
      const formData = new FormData();
      formData.append("file", kbFile);
      if (kbLabel.trim()) formData.append("label", kbLabel.trim());

      const res = await fetch("/api/resumes/knowledge-base", {
        method: "POST",
        body: formData,
      });
      const data = (await res.json()) as { item?: KnowledgeBaseItem; error?: string };
      if (!res.ok || !data.item) {
        throw new Error(data.error || "Failed to upload resume variant.");
      }

      setKbItems((prev) => [data.item!, ...prev]);
      setKbFile(null);
      setKbLabel("");
      toast.success(`Added "${data.item.label}" to Resume Knowledge Base`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Upload failed.");
    } finally {
      setUploadingKb(false);
    }
  };

  const handleKbDelete = async (item: KnowledgeBaseItem) => {
    const prev = kbItems;
    setKbItems((list) => list.filter((i) => i.path !== item.path));
    try {
      const res = await fetch(
        `/api/resumes/knowledge-base?path=${encodeURIComponent(item.path)}`,
        { method: "DELETE" }
      );
      if (!res.ok) throw new Error("Failed to remove variant.");
      toast.success(`Removed "${item.label}"`);
    } catch (err) {
      setKbItems(prev);
      toast.error(err instanceof Error ? err.message : "Remove failed.");
    }
  };

  return (
    <div className="container mx-auto px-4 py-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Resume Vault</h1>
          <p className="text-sm text-muted-foreground mt-1">
            ATS-tailored serif PDF resumes matching your original layout ({resumes.length} saved).
          </p>
        </div>

        {/* Quick Generator Bar */}
        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
          <select
            value={selectedJobId}
            onChange={(e) => setSelectedJobId(e.target.value)}
            disabled={loading || jobs.length === 0 || generating}
            aria-label="Select job to tailor resume"
            className="flex-1 sm:w-72 rounded-lg border border-input bg-surface text-foreground px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
          >
            {jobs.length === 0 ? (
              <option value="">No tracked jobs yet</option>
            ) : (
              jobs
                .slice()
                .sort((a, b) => b.match_score - a.match_score)
                .map((j) => (
                  <option key={j.id} value={j.id}>
                    [{j.match_score}%] {j.title} — {j.company}
                  </option>
                ))
            )}
          </select>

          <button
            type="button"
            onClick={handleGenerate}
            disabled={generating || !selectedJobId}
            className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
          >
            {generating ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Sparkles className="h-4 w-4" />
            )}
            {generating ? "Tailoring PDF..." : "Tailor Resume"}
          </button>
        </div>
      </div>

      {/* Multi-Resume Knowledge Base (.docx) */}
      <div className="rounded-xl border border-border/80 bg-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-semibold text-sm flex items-center gap-2">
              <BookOpen className="h-4 w-4 text-blue-400" />
              Resume Knowledge Base (.docx / Variants)
            </h2>
            <p className="text-xs text-muted-foreground mt-0.5">
              Upload your .docx resume versions (e.g. Hardware/Board Design, RF, Embedded, Systems)
              so Gemini draws real bullets &amp; skills across all of them when tailoring.
            </p>
          </div>
          <span className="rounded-full bg-blue-500/15 text-blue-300 ring-1 ring-inset ring-blue-500/25 px-2.5 py-0.5 text-xs font-medium">
            {kbItems.length} variant{kbItems.length === 1 ? "" : "s"} active
          </span>
        </div>

        <form onSubmit={handleKbUpload} className="grid gap-3 sm:grid-cols-[1fr_1.3fr_auto]">
          <input
            type="text"
            value={kbLabel}
            onChange={(e) => setKbLabel(e.target.value)}
            placeholder="Track label (e.g. RF / Embedded / Board Design)"
            className="rounded-lg border border-input bg-surface text-foreground px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
          />
          <input
            type="file"
            accept=".docx,.txt,.md,.json"
            onChange={(e) => setKbFile(e.target.files?.[0] ?? null)}
            className="rounded-lg border border-input bg-surface text-foreground px-3 py-1.5 text-xs file:mr-3 file:rounded-md file:border-0 file:bg-blue-500/15 file:px-2.5 file:py-1 file:text-xs file:font-medium file:text-blue-300"
          />
          <button
            type="submit"
            disabled={uploadingKb || !kbFile}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
          >
            {uploadingKb ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Upload className="h-4 w-4" />
            )}
            {uploadingKb ? "Uploading..." : "Add Variant"}
          </button>
        </form>

        {kbItems.length > 0 && (
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {kbItems.map((item) => (
              <div
                key={item.path}
                className="flex items-center justify-between gap-2 rounded-lg border border-border/70 bg-surface px-3 py-2 text-xs"
              >
                <div className="min-w-0">
                  <p className="font-semibold truncate">{item.label}</p>
                  <p className="text-muted-foreground truncate">
                    {item.name} · {item.charCount.toLocaleString()} chars
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleKbDelete(item)}
                  aria-label={`Remove ${item.label}`}
                  className="p-1 rounded text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {error && (
        <div className="flex items-center justify-between rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          <span className="inline-flex items-center gap-2">
            <AlertCircle className="h-4 w-4" /> {error}
          </span>
          <button
            type="button"
            onClick={() => loadData()}
            className="rounded-md bg-background px-3 py-1 text-xs font-medium text-foreground border"
          >
            Retry
          </button>
        </div>
      )}

      {loading ? (
        <div className="grid gap-4 md:grid-cols-2">
          {[1, 2].map((i) => (
            <div key={i} className="h-44 rounded-xl border bg-muted/30 animate-pulse" />
          ))}
        </div>
      ) : resumes.length === 0 ? (
        <div className="rounded-xl border bg-card p-10 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-primary/15 text-primary mb-4">
            <FileText className="h-6 w-6" />
          </div>
          <h2 className="text-lg font-semibold">No Tailored Resumes Yet</h2>
          <p className="text-sm text-muted-foreground max-w-md mx-auto mt-2">
            Pick a job above and click <strong>Tailor Resume</strong> — or click{" "}
            <strong>Resume</strong> directly on any Kanban card. Jobs scoring over 80% in the
            hourly scanner also auto-generate PDFs here.
          </p>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {resumes.map((resume) => {
            const keywords = resume.changes_made?.keywordsAdded ?? [];
            const summary = resume.changes_made?.changesSummary ?? "";
            return (
              <div
                key={resume.id}
                className="rounded-xl border bg-card p-5 shadow-sm flex flex-col justify-between space-y-4"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="font-semibold text-base leading-tight">
                        {resume.job?.title || "Tailored Resume"}
                      </h3>
                      <p className="text-sm text-muted-foreground mt-0.5">
                        {resume.job?.company || "Unknown Company"}
                      </p>
                      {resume.job?.location && (
                        <p className="inline-flex items-center gap-1 text-xs text-muted-foreground mt-1">
                          <MapPin className="h-3 w-3" /> {resume.job.location}
                        </p>
                      )}
                    </div>

                    {resume.job && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-blue-500/15 text-blue-300 ring-1 ring-inset ring-blue-500/25 px-2.5 py-0.5 text-xs font-semibold">
                        <Sparkles className="h-3 w-3" />
                        {resume.job.match_score}%
                      </span>
                    )}
                  </div>

                  {summary && (
                    <p className="text-xs text-foreground/85 leading-relaxed border border-border/70 bg-surface rounded-lg p-3">
                      {summary}
                    </p>
                  )}

                  {keywords.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {keywords.map((kw) => (
                        <span
                          key={kw}
                          className="rounded-full bg-emerald-500/15 text-emerald-300 ring-1 ring-inset ring-emerald-500/25 px-2 py-0.5 text-[11px] font-medium"
                        >
                          + {kw}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t">
                  <span className="text-xs text-muted-foreground">
                    {formatDistanceToNow(new Date(resume.created_at), { addSuffix: true })}
                  </span>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setPreviewResume(resume)}
                      className="inline-flex items-center gap-1 rounded-lg border px-3 py-1.5 text-xs font-medium hover:bg-accent"
                    >
                      <Eye className="h-3.5 w-3.5" />
                      Preview
                    </button>
                    <a
                      href={`/api/resumes/${resume.id}/pdf`}
                      className="inline-flex items-center gap-1 rounded-lg bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground hover:bg-primary/90"
                    >
                      <Download className="h-3.5 w-3.5" />
                      PDF
                    </a>
                    <button
                      type="button"
                      onClick={() => handleDelete(resume)}
                      aria-label="Delete resume"
                      className="p-1.5 rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Preview Modal */}
      {previewResume && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
          onClick={() => setPreviewResume(null)}
          role="dialog"
          aria-modal="true"
        >
          <div
            className="w-full max-w-4xl h-[90vh] rounded-xl border bg-card shadow-2xl flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b px-5 py-3">
              <div>
                <h2 className="font-semibold text-sm">
                  {previewResume.job?.title} — {previewResume.job?.company}
                </h2>
                <p className="text-xs text-muted-foreground">Tailored Single-Column Resume</p>
              </div>
              <div className="flex items-center gap-2">
                <a
                  href={`/api/resumes/${previewResume.id}/pdf`}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground hover:bg-primary/90"
                >
                  <Download className="h-3.5 w-3.5" />
                  Download PDF
                </a>
                <button
                  type="button"
                  onClick={() => setPreviewResume(null)}
                  aria-label="Close preview"
                  className="p-1.5 rounded-lg hover:bg-accent"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>
            <iframe
              src={`/api/resumes/${previewResume.id}/preview`}
              title="Resume Preview"
              className="flex-1 w-full bg-white"
            />
          </div>
        </div>
      )}
    </div>
  );
}
