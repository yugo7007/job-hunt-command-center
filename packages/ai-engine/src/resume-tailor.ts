import { GoogleGenerativeAI, type GenerativeModel } from "@google/generative-ai";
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

export class ResumeTailor {
  private model: GenerativeModel;

  constructor(apiKey: string) {
    const genAI = new GoogleGenerativeAI(apiKey);
    const modelName = process.env.GEMINI_MODEL || "gemini-2.0-flash";
    this.model = genAI.getGenerativeModel({ model: modelName });
  }

  async tailorResume(
    baseResume: Record<string, unknown>,
    jobDescription: string,
    jobTitle: string,
    company: string
  ): Promise<TailoredResume> {
    const prompt = `${PROMPTS.TAILOR_RESUME}

## Base Resume Data:
${JSON.stringify(baseResume, null, 2)}

## Target Job:
Company: ${company}
Title: ${jobTitle}

## Job Description:
${jobDescription}

Generate the tailored resume:`;

    const result = await this.model.generateContent(prompt);
    const response = result.response.text();

    const jsonMatch = response.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      throw new Error("Failed to parse AI response as JSON");
    }

    return JSON.parse(jsonMatch[0]) as TailoredResume;
  }
}
