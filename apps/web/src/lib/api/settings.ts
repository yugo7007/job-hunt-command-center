import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import type { SearchConfig, TargetCompany } from "@/lib/types";

export async function fetchTargetCompanies(): Promise<TargetCompany[]> {
  if (!isSupabaseConfigured()) {
    throw new Error("Supabase environment variables are not configured.");
  }

  const supabase = createClient();
  const { data, error } = await supabase
    .from("target_companies")
    .select("id, name, career_page_url, active, created_at")
    .order("created_at", { ascending: true });

  if (error) {
    throw new Error(error.message);
  }

  return (data ?? []) as TargetCompany[];
}

export async function addTargetCompany(
  name: string,
  careerPageUrl: string
): Promise<TargetCompany> {
  if (!isSupabaseConfigured()) {
    throw new Error("Supabase environment variables are not configured.");
  }

  const supabase = createClient();
  const { data, error } = await supabase
    .from("target_companies")
    .insert({
      name: name.trim(),
      career_page_url: careerPageUrl.trim() || null,
      active: true,
    })
    .select("id, name, career_page_url, active, created_at")
    .single();

  if (error || !data) {
    throw new Error(error?.message ?? "Failed to add target company.");
  }

  return data as TargetCompany;
}

export async function toggleTargetCompany(id: string, active: boolean): Promise<void> {
  if (!isSupabaseConfigured()) {
    throw new Error("Supabase environment variables are not configured.");
  }

  const supabase = createClient();
  const { error } = await supabase
    .from("target_companies")
    .update({ active })
    .eq("id", id);

  if (error) {
    throw new Error(error.message);
  }
}

export async function deleteTargetCompany(id: string): Promise<void> {
  if (!isSupabaseConfigured()) {
    throw new Error("Supabase environment variables are not configured.");
  }

  const supabase = createClient();
  const { error } = await supabase.from("target_companies").delete().eq("id", id);
  if (error) {
    throw new Error(error.message);
  }
}

export async function fetchSearchConfig(): Promise<SearchConfig | null> {
  if (!isSupabaseConfigured()) {
    throw new Error("Supabase environment variables are not configured.");
  }

  const supabase = createClient();
  const { data, error } = await supabase
    .from("search_configs")
    .select("id, keywords, locations, seniority, active")
    .order("created_at", { ascending: true })
    .limit(1)
    .maybeSingle();

  if (error) {
    throw new Error(error.message);
  }

  return (data as SearchConfig | null) ?? null;
}

export async function updateSearchConfig(
  id: string,
  updates: { keywords: string[]; locations: string[]; seniority: string }
): Promise<SearchConfig> {
  if (!isSupabaseConfigured()) {
    throw new Error("Supabase environment variables are not configured.");
  }

  const supabase = createClient();
  const { data, error } = await supabase
    .from("search_configs")
    .update({
      keywords: updates.keywords,
      locations: updates.locations,
      seniority: updates.seniority,
    })
    .eq("id", id)
    .select("id, keywords, locations, seniority, active")
    .single();

  if (error || !data) {
    throw new Error(error?.message ?? "Failed to update search settings.");
  }

  return data as SearchConfig;
}
