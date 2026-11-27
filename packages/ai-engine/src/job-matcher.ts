import { GoogleGenerativeAI } from "@google/generative-ai";
import { PROMPTS } from "./prompts";

export interface MatchResult {
  score: number;
  matchedSkills: string[];
  missingSkills: string[];
  reasoning: string;
}

const DEFAULT_FALLBACK_MODELS = [
  "gemini-3-flash-preview",
  "gemini-3.1-flash-lite-preview",
  "gemini-flash-latest",
];

function isTransientError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return msg.includes("503") || msg.includes("429") || msg.includes("overloaded");
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class JobMatcher {
  private genAI: GoogleGenerativeAI;
  private models: string[];

  constructor(apiKey: string, modelName?: string) {
    this.genAI = new GoogleGenerativeAI(apiKey);
    const preferred = modelName || process.env.GEMINI_MODEL || DEFAULT_FALLBACK_MODELS[0];
    this.models = Array.from(new Set([preferred, ...DEFAULT_FALLBACK_MODELS]));
  }

  private async generateWithFallback(prompt: string): Promise<string> {
    let lastError: unknown;

    for (const modelName of this.models) {
      for (let attempt = 0; attempt < 2; attempt++) {
        try {
          const model = this.genAI.getGenerativeModel({
            model: modelName,
            generationConfig: { responseMimeType: "application/json" },
          });
          const result = await model.generateContent(prompt);
          return result.response.text();
        } catch (err) {
          lastError = err;
          if (isTransientError(err) && attempt === 0) {
            await sleep(2000);
            continue;
          }
          break;
        }
      }
    }

    throw lastError instanceof Error ? lastError : new Error(String(lastError));
  }

  async scoreJob(
    resumeProfile: Record<string, unknown>,
    jobDescription: string,
    additionalKnowledge?: string
  ): Promise<MatchResult> {
    const truncatedDescription = jobDescription.slice(0, 6000);
    const kbSection = additionalKnowledge?.trim()
      ? `\n\n## Additional Resume Variants & Background Knowledge:\n${additionalKnowledge.trim().slice(0, 6000)}`
      : "";

    const prompt = `${PROMPTS.JOB_MATCH_SCORE}

## Candidate Resume Profile:
${JSON.stringify(resumeProfile, null, 2)}${kbSection}

## Job Description:
${truncatedDescription}

Provide your scoring:`;

    const response = await this.generateWithFallback(prompt);
    const jsonMatch = response.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      throw new Error("Failed to parse AI response as JSON");
    }

    const parsed = JSON.parse(jsonMatch[0]) as Partial<MatchResult>;
    const rawScore = typeof parsed.score === "number" ? parsed.score : Number(parsed.score ?? 0);

    return {
      score: Math.max(0, Math.min(100, Math.round(Number.isFinite(rawScore) ? rawScore : 0))),
      matchedSkills: Array.isArray(parsed.matchedSkills)
        ? parsed.matchedSkills.map((s) => String(s))
        : [],
      missingSkills: Array.isArray(parsed.missingSkills)
        ? parsed.missingSkills.map((s) => String(s))
        : [],
      reasoning: typeof parsed.reasoning === "string" ? parsed.reasoning : "",
    };
  }

  async batchScore(
    resumeProfile: Record<string, unknown>,
    jobs: { id: string; description: string }[]
  ): Promise<Map<string, MatchResult>> {
    const results = new Map<string, MatchResult>();

    const batchSize = 2;
    for (let i = 0; i < jobs.length; i += batchSize) {
      const batch = jobs.slice(i, i + batchSize);
      await Promise.all(
        batch.map(async (job) => {
          const result = await this.scoreJob(resumeProfile, job.description);
          results.set(job.id, result);
        })
      );
      if (i + batchSize < jobs.length) {
        await sleep(500);
      }
    }

    return results;
  }
}
