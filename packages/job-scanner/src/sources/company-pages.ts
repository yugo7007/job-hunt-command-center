import type { JobSource, JobResult, ScanConfig } from "../types";

interface CompanyConfig {
  name: string;
  careerUrl: string;
}

const DEFAULT_TARGET_COMPANIES: CompanyConfig[] = [
  {
    name: "SolarEdge",
    careerUrl: "https://www.solaredge.com/en/company/careers",
  },
];

/**
 * Direct watcher for configured target company career pages
 */
export class CompanyPageSource implements JobSource {
  name = "Company Pages";
  private companies: CompanyConfig[];

  constructor(companies: CompanyConfig[] = DEFAULT_TARGET_COMPANIES) {
    this.companies = companies;
  }

  async search(_config: ScanConfig): Promise<JobResult[]> {
    const results: JobResult[] = [];

    for (const company of this.companies) {
      try {
        console.log(`[CompanyPages] Watching ${company.name} at ${company.careerUrl}`);
      } catch (error) {
        console.error(`[CompanyPages] Error checking ${company.name}:`, error);
      }
    }

    return results;
  }
}
