export interface JobResult {
  title: string;
  company: string;
  location: string;
  description: string;
  sourceUrl: string;
  sourceName: string;
  postedAt?: string;
  salary?: string;
  rawData: Record<string, unknown>;
}

export interface ScanConfig {
  keywords: string[];
  locations: string[];
  seniority?: string;
  maxResults?: number;
}

export interface JobSource {
  name: string;
  search(config: ScanConfig): Promise<JobResult[]>;
}
