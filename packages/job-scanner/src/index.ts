export { JobScanner } from "./scanner";
export { generateJobHash, deduplicateJobs } from "./deduplicator";
export {
  LinkedInEmailAlertsSource,
  type LinkedInAlertsOptions,
} from "./sources/linkedin-alerts";
export { SerpAPISource, type SerpAPIOptions } from "./sources/serpapi";
export { discoverBoardUrlFromCareerPage } from "./sources/company-pages";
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
