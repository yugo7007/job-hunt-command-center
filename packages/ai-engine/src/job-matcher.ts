import { GoogleGenerativeAI, type GenerativeModel } from "@google/generative-ai";
import { PROMPTS } from "./prompts";

export interface MatchResult {
  score: number;
  matchedSkills: string[];
  missingSkills: string[];
  reasoning: string;
}

export class JobMatcher {
  private model: GenerativeModel;

  constructor(apiKey: string) {
    const genAI = new GoogleGenerativeAI(apiKey);
    const modelName = process.env.GEMINI_MODEL || "gemini-2.0-flash";
    this.model = genAI.getGenerativeModel({ model: modelName });
  }

  async scoreJob(
    resumeProfile: Record<string, unknown>,
    jobDescription: string
  ): Promise<MatchResult> {
    const prompt = `${PROMPTS.JOB_MATCH_SCORE}

## Candidate Resume Profile:
${JSON.stringify(resumeProfile, null, 2)}

## Job Description:
${jobDescription}

Provide your scoring:`;

    const result = await this.model.generateContent(prompt);
    const response = result.response.text();

    const jsonMatch = response.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      throw new Error("Failed to parse AI response as JSON");
    }

    return JSON.parse(jsonMatch[0]) as MatchResult;
  }

  async batchScore(
    resumeProfile: Record<string, unknown>,
    jobs: { id: string; description: string }[]
  ): Promise<Map<string, MatchResult>> {
    const results = new Map<string, MatchResult>();

    const batchSize = 5;
    for (let i = 0; i < jobs.length; i += batchSize) {
      const batch = jobs.slice(i, i + batchSize);
      await Promise.all(
        batch.map(async (job) => {
          const result = await this.scoreJob(resumeProfile, job.description);
          results.set(job.id, result);
        })
      );
    }

    return results;
  }
}
