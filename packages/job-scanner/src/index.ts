export { JobScanner } from "./scanner";
export { generateJobHash, deduplicateJobs } from "./deduplicator";
export {
  LinkedInEmailAlertsSource,
  type LinkedInAlertsOptions,
} from "./sources/linkedin-alerts";
export type { JobResult, ScanConfig, JobSource } from "./types";
