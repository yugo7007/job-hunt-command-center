export type JobStatus = "new" | "reviewing" | "applied" | "interview" | "offer" | "rejected";

export const APPLICATION_STATUSES: readonly JobStatus[] = [
  "applied",
  "interview",
  "offer",
  "rejected",
];

export const JOB_STATUS_OPTIONS: { value: JobStatus; label: string }[] = [
  { value: "new", label: "New Matches" },
  { value: "reviewing", label: "Reviewing" },
  { value: "applied", label: "Applied" },
  { value: "interview", label: "Interview" },
  { value: "offer", label: "Offer" },
  { value: "rejected", label: "Rejected" },
];

export interface Job {
  id: string;
  title: string;
  company: string;
  location: string;
  description: string;
  source_url: string;
  source_name: string;
  match_score: number;
  status: JobStatus;
  raw_data: Record<string, unknown>;
  found_at: string;
  created_at: string;
}

export interface Application {
  id: string;
  job_id: string;
  status: JobStatus;
  notes: string;
  applied_at: string | null;
  last_activity: string;
  follow_up_date: string | null;
  created_at: string;
}

export interface Resume {
  id: string;
  job_id: string;
  tailored_content: string;
  pdf_url: string;
  changes_made: Record<string, unknown>;
  created_at: string;
}

export interface EmailThread {
  id: string;
  application_id: string;
  gmail_thread_id: string;
  subject: string;
  last_message_preview: string;
  direction: "inbound" | "outbound";
  last_updated: string;
}

export interface TargetCompany {
  id: string;
  name: string;
  career_page_url: string;
  active: boolean;
  created_at: string;
}

export interface SearchConfig {
  id: string;
  keywords: string[];
  locations: string[];
  seniority: string;
  active: boolean;
}

export interface JobWithDetails {
  id: string;
  title: string;
  company: string;
  location: string;
  description: string;
  source_url: string;
  source_name: string;
  match_score: number;
  status: JobStatus;
  raw_data: Record<string, unknown>;
  found_at: string;
  created_at: string;
  notes: string;
  follow_up_date: string | null;
  applied_at: string | null;
  application_id: string | null;
  has_resume: boolean;
}

export interface NewJobInput {
  title: string;
  company: string;
  location: string;
  match_score: number;
  status: JobStatus;
  source_url: string;
  source_name: string;
  description: string;
}

export function isApplicationStatus(status: JobStatus): boolean {
  return APPLICATION_STATUSES.includes(status);
}
