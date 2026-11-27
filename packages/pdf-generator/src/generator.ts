import puppeteer from "puppeteer";
import { resumeTemplate } from "./template";

export interface ResumeData {
  personalInfo: {
    fullName: string;
    title: string;
    phone: string;
    email: string;
    linkedin: string;
  };
  summary: string;
  experience: {
    organization: string;
    period: string;
    highlights: string[];
  }[];
  education: {
    degree: string;
    institution: string;
    graduationYear: number;
    specialization: string;
  }[];
  skills: {
    primary: string[];
    secondary: string[];
    tools: string[];
  };
  projects: {
    title: string;
    year: number;
    context: string;
    grade?: string;
    highlights: string[];
  }[];
  languages: {
    language: string;
    proficiency: string;
  }[];
  volunteering?: {
    role: string;
    organization: string;
    year: number;
    description: string;
  }[];
}

export class PDFGenerator {
  async generateResumePDF(data: ResumeData): Promise<Buffer> {
    const html = resumeTemplate(data);

    const browser = await puppeteer.launch({
      headless: true,
      args: ["--no-sandbox", "--disable-setuid-sandbox"],
    });

    try {
      const page = await browser.newPage();
      await page.setContent(html, { waitUntil: "networkidle0" });

      const pdf = await page.pdf({
        format: "A4",
        margin: { top: "0.5in", right: "0.6in", bottom: "0.5in", left: "0.6in" },
        printBackground: true,
      });

      return Buffer.from(pdf);
    } finally {
      await browser.close();
    }
  }
}
