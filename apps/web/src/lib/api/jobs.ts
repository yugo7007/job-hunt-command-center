import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import {
  isApplicationStatus,
  type JobStatus,
  type JobWithDetails,
  type NewJobInput,
} from "@/lib/types";

interface RawApplicationRow {
  id: string;
  status: string;
  notes: string | null;
  applied_at: string | null;
  follow_up_date: string | null;
}

interface RawResumeRow {
  id: string;
}

interface RawJobRow {
  id: string;
  title: string;
  company: string;
  location: string | null;
  description: string | null;
  source_url: string | null;
  source_name: string | null;
  match_score: number | null;
  status: string;
  raw_data: Record<string, unknown> | null;
  found_at: string;
  created_at: string;
  applications: RawApplicationRow[] | RawApplicationRow | null;
  resumes: RawResumeRow[] | RawResumeRow | null;
}

function normalizeJobRow(row: RawJobRow): JobWithDetails {
  const rawData = row.raw_data ?? {};
  const apps = Array.isArray(row.applications)
    ? row.applications
    : row.applications
      ? [row.applications]
      : [];
  const primaryApp = apps[0] ?? null;

  const resumes = Array.isArray(row.resumes)
    ? row.resumes
    : row.resumes
      ? [row.resumes]
      : [];

  const rawNotes = typeof rawData.notes === "string" ? rawData.notes : "";
  const rawFollowUp =
    typeof rawData.follow_up_date === "string" ? rawData.follow_up_date : null;

  return {
    id: row.id,
    title: row.title,
    company: row.company,
    location: row.location ?? "",
    description: row.description ?? "",
    source_url: row.source_url ?? "",
    source_name: row.source_name ?? "Manual",
    match_score: row.match_score ?? 0,
    status: row.status as JobStatus,
    raw_data: rawData,
    found_at: row.found_at,
    created_at: row.created_at,
    notes: primaryApp?.notes ?? rawNotes,
    follow_up_date: primaryApp?.follow_up_date ?? rawFollowUp,
    applied_at: primaryApp?.applied_at ?? null,
    application_id: primaryApp?.id ?? null,
    has_resume: resumes.length > 0,
  };
}

function buildManualJobHash(title: string, company: string): string {
  return `manual|${title.toLowerCase().trim()}|${company.toLowerCase().trim()}|${Date.now()}|${Math.random()
    .toString(36)
    .slice(2, 8)}`;
}

export async function fetchJobsWithDetails(): Promise<JobWithDetails[]> {
  if (!isSupabaseConfigured()) {
    throw new Error("Supabase environment variables are not configured.");
  }

  const supabase = createClient();
  const { data, error } = await supabase
    .from("jobs")
    .select(
      "id, title, company, location, description, source_url, source_name, match_score, status, raw_data, found_at, created_at, applications(id, status, notes, applied_at, follow_up_date), resumes(id)"
    )
    .neq("status", "dismissed")
    .order("found_at", { ascending: false });

  if (error) {
    throw new Error(error.message);
  }

  return (data as unknown as RawJobRow[]).map(normalizeJobRow);
}

export async function createJob(input: NewJobInput): Promise<JobWithDetails> {
  if (!isSupabaseConfigured()) {
    throw new Error("Supabase environment variables are not configured.");
  }

  const supabase = createClient();
  const nowIso = new Date().toISOString();

  const { data: insertedJob, error: jobError } = await supabase
    .from("jobs")
    .insert({
      title: input.title.trim(),
      company: input.company.trim(),
      location: input.location.trim() || null,
      description: input.description.trim() || null,
      source_url: input.source_url.trim() || null,
      source_name: input.source_name.trim() || "Manual",
      match_score: Math.max(0, Math.min(100, Math.round(input.match_score))),
      status: input.status,
      job_hash: buildManualJobHash(input.title, input.company),
      raw_data: {},
      found_at: nowIso,
    })
    .select()
    .single();

  if (jobError || !insertedJob) {
    throw new Error(jobError?.message ?? "Failed to create job.");
  }

  let applicationId: string | null = null;
  let appliedAt: string | null = null;

  if (isApplicationStatus(input.status)) {
    const { data: appRow, error: appError } = await supabase
      .from("applications")
      .insert({
        job_id: insertedJob.id,
        status: input.status,
        notes: "",
        applied_at: nowIso,
        last_activity: nowIso,
      })
      .select("id, applied_at")
      .single();

    if (appError) {
      throw new Error(appError.message);
    }

    applicationId = appRow?.id ?? null;
    appliedAt = appRow?.applied_at ?? nowIso;
  }

  return {
    id: insertedJob.id,
    title: insertedJob.title,
    company: insertedJob.company,
    location: insertedJob.location ?? "",
    description: insertedJob.description ?? "",
    source_url: insertedJob.source_url ?? "",
    source_name: insertedJob.source_name ?? "Manual",
    match_score: insertedJob.match_score ?? 0,
    status: insertedJob.status as JobStatus,
    raw_data: (insertedJob.raw_data as Record<string, unknown>) ?? {},
    found_at: insertedJob.found_at,
    created_at: insertedJob.created_at,
    notes: "",
    follow_up_date: null,
    applied_at: appliedAt,
    application_id: applicationId,
    has_resume: false,
  };
}

export async function updateJobStatus(
  job: JobWithDetails,
  newStatus: JobStatus
): Promise<void> {
  if (!isSupabaseConfigured()) {
    throw new Error("Supabase environment variables are not configured.");
  }

  const supabase = createClient();
  const nowIso = new Date().toISOString();

  const { error: jobError } = await supabase
    .from("jobs")
    .update({ status: newStatus })
    .eq("id", job.id);

  if (jobError) {
    throw new Error(jobError.message);
  }

  if (isApplicationStatus(newStatus)) {
    const { data: existingApp, error: lookupError } = await supabase
      .from("applications")
      .select("id, applied_at")
      .eq("job_id", job.id)
      .maybeSingle();

    if (lookupError) {
      throw new Error(lookupError.message);
    }

    if (existingApp) {
      const { error: appUpdateError } = await supabase
        .from("applications")
        .update({
          status: newStatus,
          last_activity: nowIso,
          applied_at: existingApp.applied_at ?? nowIso,
        })
        .eq("id", existingApp.id);

      if (appUpdateError) {
        throw new Error(appUpdateError.message);
      }
    } else {
      const { error: appInsertError } = await supabase.from("applications").insert({
        job_id: job.id,
        status: newStatus,
        notes: job.notes ?? "",
        follow_up_date: job.follow_up_date || null,
        applied_at: nowIso,
        last_activity: nowIso,
      });

      if (appInsertError) {
        throw new Error(appInsertError.message);
      }
    }
  }
}

export interface JobDetailsUpdate {
  title: string;
  company: string;
  location: string;
  match_score: number;
  status: JobStatus;
  source_url: string;
  description: string;
  notes: string;
  follow_up_date: string | null;
}

export async function updateJobDetails(
  job: JobWithDetails,
  updates: JobDetailsUpdate
): Promise<JobWithDetails> {
  if (!isSupabaseConfigured()) {
    throw new Error("Supabase environment variables are not configured.");
  }

  const supabase = createClient();
  const nowIso = new Date().toISOString();
  const normalizedFollowUp = updates.follow_up_date ? updates.follow_up_date : null;
  const mergedRawData: Record<string, unknown> = {
    ...job.raw_data,
    notes: updates.notes,
    follow_up_date: normalizedFollowUp,
  };

  const { data: updatedJob, error: jobError } = await supabase
    .from("jobs")
    .update({
      title: updates.title.trim(),
      company: updates.company.trim(),
      location: updates.location.trim() || null,
      match_score: Math.max(0, Math.min(100, Math.round(updates.match_score))),
      status: updates.status,
      source_url: updates.source_url.trim() || null,
      description: updates.description.trim() || null,
      raw_data: mergedRawData,
    })
    .eq("id", job.id)
    .select()
    .single();

  if (jobError || !updatedJob) {
    throw new Error(jobError?.message ?? "Failed to update job.");
  }

  let applicationId = job.application_id;
  let appliedAt = job.applied_at;

  const { data: existingApp, error: lookupError } = await supabase
    .from("applications")
    .select("id, applied_at")
    .eq("job_id", job.id)
    .maybeSingle();

  if (lookupError) {
    throw new Error(lookupError.message);
  }

  if (existingApp) {
    const appUpdatePayload: Record<string, unknown> = {
      notes: updates.notes,
      follow_up_date: normalizedFollowUp,
      last_activity: nowIso,
    };
    if (isApplicationStatus(updates.status)) {
      appUpdatePayload.status = updates.status;
      appUpdatePayload.applied_at = existingApp.applied_at ?? nowIso;
    }

    const { error: appUpdateError } = await supabase
      .from("applications")
      .update(appUpdatePayload)
      .eq("id", existingApp.id);

    if (appUpdateError) {
      throw new Error(appUpdateError.message);
    }

    applicationId = existingApp.id;
    appliedAt = (appUpdatePayload.applied_at as string | null) ?? existingApp.applied_at;
  } else if (isApplicationStatus(updates.status)) {
    const { data: insertedApp, error: appInsertError } = await supabase
      .from("applications")
      .insert({
        job_id: job.id,
        status: updates.status,
        notes: updates.notes,
        follow_up_date: normalizedFollowUp,
        applied_at: nowIso,
        last_activity: nowIso,
      })
      .select("id, applied_at")
      .single();

    if (appInsertError) {
      throw new Error(appInsertError.message);
    }

    applicationId = insertedApp?.id ?? null;
    appliedAt = insertedApp?.applied_at ?? nowIso;
  }

  return {
    ...job,
    title: updatedJob.title,
    company: updatedJob.company,
    location: updatedJob.location ?? "",
    description: updatedJob.description ?? "",
    source_url: updatedJob.source_url ?? "",
    match_score: updatedJob.match_score ?? 0,
    status: updatedJob.status as JobStatus,
    raw_data: mergedRawData,
    notes: updates.notes,
    follow_up_date: normalizedFollowUp,
    application_id: applicationId,
    applied_at: appliedAt,
  };
}

export async function deleteJob(jobId: string): Promise<void> {
  if (!isSupabaseConfigured()) {
    throw new Error("Supabase environment variables are not configured.");
  }

  const supabase = createClient();
  // Soft-delete as 'dismissed' so job_hash and source_url stay blocked in future scans
  const { error: jobError } = await supabase
    .from("jobs")
    .update({ status: "dismissed" })
    .eq("id", jobId);
  if (jobError) {
    throw new Error(jobError.message);
  }

  // Remove linked application row (if any) so analytics counts don't include dismissed jobs
  await supabase.from("applications").delete().eq("job_id", jobId);
}
