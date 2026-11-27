import { createClient } from "@supabase/supabase-js";
import { JobScanner } from "./scanner";
import type { ScanConfig } from "./types";

const DEFAULT_CONFIG: ScanConfig = {
  keywords: [
    "System Engineer",
    "RF Engineer",
    "Embedded Systems Engineer",
    "Board Design Engineer",
    "PCB Design Engineer",
  ],
  locations: [
    "Tel Aviv",
    "Herzliya",
    "Kfar Saba",
    "Rishon LeZion",
    "Rehovot",
    "Ness Ziona",
    "Ashdod",
  ],
  seniority: "junior",
};

async function main() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const serpApiKey = process.env.SERPAPI_KEY;

  const existingHashes = new Set<string>();
  if (supabaseUrl && serviceRoleKey) {
    const supabase = createClient(supabaseUrl, serviceRoleKey);
    const { data } = await supabase.from("jobs").select("job_hash");
    for (const row of data || []) {
      if (row.job_hash) existingHashes.add(row.job_hash);
    }
  } else {
    console.log("Supabase credentials not set; running scanner in dry-run mode.");
  }

  const scanner = new JobScanner(serpApiKey);
  const newJobs = await scanner.scan(DEFAULT_CONFIG, existingHashes);
  console.log(`Scan finished. ${newJobs.length} new job(s) ready for scoring.`);
}

main().catch((err) => {
  console.error("Scanner failed:", err);
  process.exit(1);
});
