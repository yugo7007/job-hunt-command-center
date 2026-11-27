import { GoogleGenerativeAI } from "@google/generative-ai";
import { PROMPTS } from "./prompts";

export interface TailoredResume {
  summary: string;
  experience: {
    organization: string;
    period: string;
    highlights: string[];
  }[];
  skills: {
    primary: string[];
    secondary: string[];
    tools: string[];
  };
  projects: {
    title: string;
    highlights: string[];
  }[];
  keywordsAdded: string[];
  changesSummary: string;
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

function toStringArray(value: unknown): string[] {
  return Array.isArray(value) ? value.map((v) => String(v)).filter(Boolean) : [];
}

export class ResumeTailor {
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

  async tailorResume(
    baseResume: Record<string, unknown>,
    jobDescription: string,
    jobTitle: string,
    company: string,
    additionalKnowledge?: string
  ): Promise<TailoredResume> {
    const kbSection = additionalKnowledge?.trim()
      ? `\n\n## Additional Resume Variants & Background Knowledge (draw real phrasing, projects & skills from here when relevant to the target role):\n${additionalKnowledge.trim().slice(0, 8000)}`
      : "";

    const prompt = `${PROMPTS.TAILOR_RESUME}

## Base Resume Data:
${JSON.stringify(baseResume, null, 2)}${kbSection}

## Target Job:
Company: ${company}
Title: ${jobTitle}

## Job Description:
${jobDescription.slice(0, 6000)}

Generate the tailored resume:`;

    const response = await this.generateWithFallback(prompt);
    const jsonMatch = response.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      throw new Error("Failed to parse AI response as JSON");
    }

    const parsed = JSON.parse(jsonMatch[0]) as Partial<TailoredResume>;

    return {
      summary: typeof parsed.summary === "string" ? parsed.summary : "",
      experience: Array.isArray(parsed.experience)
        ? parsed.experience.map((exp) => ({
            organization: String(exp?.organization ?? ""),
            period: String(exp?.period ?? ""),
            highlights: toStringArray(exp?.highlights),
          }))
        : [],
      skills: {
        primary: toStringArray(parsed.skills?.primary),
        secondary: toStringArray(parsed.skills?.secondary),
        tools: toStringArray(parsed.skills?.tools),
      },
      projects: Array.isArray(parsed.projects)
        ? parsed.projects.map((proj) => ({
            title: String(proj?.title ?? ""),
            highlights: toStringArray(proj?.highlights),
          }))
        : [],
      keywordsAdded: toStringArray(parsed.keywordsAdded),
      changesSummary: typeof parsed.changesSummary === "string" ? parsed.changesSummary : "",
    };
  }
}
