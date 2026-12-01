export { JobScanner } from "./scanner";
export { generateJobHash, deduplicateJobs } from "./deduplicator";
export {
  LinkedInEmailAlertsSource,
  type LinkedInAlertsOptions,
} from "./sources/linkedin-alerts";
export {
  SerpAPISource,
  type SerpAPIOptions,
  type SerpAPIQuerySpec,
  type SerpAPIRunStats,
} from "./sources/serpapi";
export {
  discoverBoardUrlFromCareerPage,
  fetchJobsFromBoardUrl,
  resolveBoardUrl,
} from "./sources/company-pages";
export {
  isStaffingAgency,
  isChipDesignRole,
  isNonBscOrStudentRole,
  isOverSeniorRole,
  isRelevantEngineeringRole,
  matchesLocation,
  preRankJobs,
  extractMinRequiredYears,
  requiresTooMuchExperience,
} from "./utils";
export type { JobResult, ScanConfig, JobSource } from "./types";
