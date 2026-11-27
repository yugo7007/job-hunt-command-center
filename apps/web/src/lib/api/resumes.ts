import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";

export interface ResumeChangesMade {
  keywordsAdded?: string[];
  changesSummary?: string;
}

export interface ResumeWithJob {
  id: string;
  job_id: string;
  tailored_content: Record<string, unknown>;
  pdf_storage_path: string | null;
  changes_made: ResumeChangesMade;
  created_at: string;
  job: {
    id: string;
    title: string;
    company: string;
    location: string;
    match_score: number;
    status: string;
  } | null;
}

interface RawResumeQueryRow {
  id: string;
  job_id: string;
  tailored_content: Record<string, unknown>;
  pdf_storage_path: string | null;
  changes_made: ResumeChangesMade | null;
  created_at: string;
  jobs:
    | {
        id: string;
        title: string;
        company: string;
        location: string | null;
        match_score: number | null;
        status: string;
      }
    | {
        id: string;
        title: string;
        company: string;
        location: string | null;
        match_score: number | null;
        status: string;
      }[]
    | null;
}

export async function fetchResumesWithJobs(): Promise<ResumeWithJob[]> {
  if (!isSupabaseConfigured()) {
    throw new Error("Supabase environment variables are not configured.");
  }

  const supabase = createClient();
  const { data, error } = await supabase
    .from("resumes")
    .select(
      "id, job_id, tailored_content, pdf_storage_path, changes_made, created_at, jobs(id, title, company, location, match_score, status)"
    )
    .order("created_at", { ascending: false });

  if (error) {
    throw new Error(error.message);
  }

  return (data as unknown as RawResumeQueryRow[]).map((row) => {
    const jobObj = Array.isArray(row.jobs) ? row.jobs[0] : row.jobs;
    return {
      id: row.id,
      job_id: row.job_id,
      tailored_content: row.tailored_content ?? {},
      pdf_storage_path: row.pdf_storage_path,
      changes_made: row.changes_made ?? {},
      created_at: row.created_at,
      job: jobObj
        ? {
            id: jobObj.id,
            title: jobObj.title,
            company: jobObj.company,
            location: jobObj.location ?? "",
            match_score: jobObj.match_score ?? 0,
            status: jobObj.status,
          }
        : null,
    };
  });
}

export async function generateResumeForJob(jobId: string): Promise<ResumeWithJob> {
  const response = await fetch("/api/resumes/generate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ jobId }),
  });

  const data = (await response.json()) as {
    resume?: ResumeWithJob;
    error?: string;
  };

  if (!response.ok || !data.resume) {
    throw new Error(data.error || "Failed to generate tailored resume.");
  }

  return data.resume;
}

export async function deleteResume(resumeId: string): Promise<void> {
  if (!isSupabaseConfigured()) {
    throw new Error("Supabase environment variables are not configured.");
  }

  const supabase = createClient();
  const { error } = await supabase.from("resumes").delete().eq("id", resumeId);
  if (error) {
    throw new Error(error.message);
  }
}
