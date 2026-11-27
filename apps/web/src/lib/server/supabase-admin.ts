import fs from "fs";
import path from "path";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

export const RESUMES_BUCKET = "resumes";
export const BASE_RESUME_STORAGE_PATH = "base/base-resume.json";
export const KNOWLEDGE_BASE_PREFIX = "knowledge-base";

export interface KnowledgeBaseResume {
  name: string;
  path: string;
  label: string;
  text: string;
  uploadedAt: string;
}

export function createAdminSupabaseClient(): {
  supabase: SupabaseClient;
  hasServiceRole: boolean;
} {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || (!serviceKey && !anonKey)) {
    throw new Error("Supabase URL or API key is not configured.");
  }

  return {
    supabase: createClient(url, (serviceKey || anonKey)!),
    hasServiceRole: Boolean(serviceKey),
  };
}

export async function ensureResumesBucket(supabase: SupabaseClient): Promise<void> {
  const { data: buckets, error } = await supabase.storage.listBuckets();
  if (error) {
    throw new Error(`Failed to list storage buckets: ${error.message}`);
  }
  if (!buckets.some((b) => b.name === RESUMES_BUCKET)) {
    const { error: createErr } = await supabase.storage.createBucket(RESUMES_BUCKET, {
      public: false,
    });
    if (createErr && !createErr.message.toLowerCase().includes("already exists")) {
      throw new Error(`Failed to create resumes bucket: ${createErr.message}`);
    }
  }
}

export async function loadBaseResume(
  supabase: SupabaseClient
): Promise<Record<string, unknown>> {
  try {
    const { data, error } = await supabase.storage
      .from(RESUMES_BUCKET)
      .download(BASE_RESUME_STORAGE_PATH);
    if (!error && data) {
      const text = await data.text();
      return JSON.parse(text) as Record<string, unknown>;
    }
  } catch {
    // Fall through to local/env sources
  }

  const localCandidates = [
    path.resolve(process.cwd(), "data/base-resume.json"),
    path.resolve(process.cwd(), "../../data/base-resume.json"),
  ];
  for (const filePath of localCandidates) {
    if (fs.existsSync(filePath)) {
      return JSON.parse(fs.readFileSync(filePath, "utf8")) as Record<string, unknown>;
    }
  }

  if (process.env.BASE_RESUME_JSON) {
    return JSON.parse(process.env.BASE_RESUME_JSON) as Record<string, unknown>;
  }

  throw new Error(
    "Base resume not found. Upload base-resume.json to Supabase Storage (resumes/base/base-resume.json) or set BASE_RESUME_JSON."
  );
}

export async function loadKnowledgeBaseResumes(
  supabase: SupabaseClient
): Promise<KnowledgeBaseResume[]> {
  try {
    const { data: files, error } = await supabase.storage
      .from(RESUMES_BUCKET)
      .list(KNOWLEDGE_BASE_PREFIX, { limit: 25 });

    if (error || !files || files.length === 0) return [];

    const items: KnowledgeBaseResume[] = [];
    for (const file of files) {
      if (!file.name.endsWith(".json")) continue;
      const fullPath = `${KNOWLEDGE_BASE_PREFIX}/${file.name}`;
      const { data: blob, error: dlErr } = await supabase.storage
        .from(RESUMES_BUCKET)
        .download(fullPath);
      if (dlErr || !blob) continue;

      try {
        const parsed = JSON.parse(await blob.text()) as {
          label?: string;
          filename?: string;
          text?: string;
          uploadedAt?: string;
        };
        items.push({
          name: parsed.filename || file.name,
          path: fullPath,
          label: parsed.label || parsed.filename || file.name,
          text: parsed.text || "",
          uploadedAt: parsed.uploadedAt || file.created_at || new Date().toISOString(),
        });
      } catch {
        // Ignore malformed entry
      }
    }

    return items.sort(
      (a, b) => new Date(b.uploadedAt).getTime() - new Date(a.uploadedAt).getTime()
    );
  } catch {
    return [];
  }
}

export function formatKnowledgeBaseContext(items: KnowledgeBaseResume[]): string {
  if (!items.length) return "";
  return items
    .map(
      (item, idx) =>
        `### Resume Variant ${idx + 1}: ${item.label} (${item.name})\n${item.text.slice(0, 3000)}`
    )
    .join("\n\n");
}
