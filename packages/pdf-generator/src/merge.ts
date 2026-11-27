import type { ResumeData } from "./generator";

export interface TailoredResumePatch {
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
  keywordsAdded?: string[];
  changesSummary?: string;
}

interface RawBaseResume {
  personalInfo?: Partial<ResumeData["personalInfo"]>;
  summary?: string;
  experience?: {
    organization?: string;
    roleSubtitle?: string;
    period?: string;
    highlights?: string[];
  }[];
  education?: {
    degree?: string;
    institution?: string;
    graduationYear?: number;
    specialization?: string;
    coursework?: {
      communicationsAndSignals?: string[];
      rfAndCircuits?: string[];
      softwareAndData?: string[];
    };
  }[];
  skills?: {
    communicationsAndSystems?: string[];
    programmingAndTools?: string[];
    hardwareAndLab?: string[];
    primary?: string[];
    secondary?: string[];
    tools?: string[];
  };
  projects?: {
    title?: string;
    year?: number;
    context?: string;
    grade?: string;
    highlights?: string[];
  }[];
  languages?: {
    language?: string;
    proficiency?: string;
  }[];
  volunteering?: {
    role?: string;
    organization?: string;
    year?: number;
    description?: string;
  }[];
}

export function mergeTailoredResume(
  baseInput: Record<string, unknown>,
  tailored: TailoredResumePatch
): ResumeData {
  const base = baseInput as unknown as RawBaseResume;

  const basePersonal = base.personalInfo ?? {};
  const personalInfo: ResumeData["personalInfo"] = {
    fullName: basePersonal.fullName || "Yuval Goldner",
    title:
      basePersonal.title ||
      "Electrical & Computer Engineer | Communications, Systems & Cyber",
    phone: basePersonal.phone || "",
    email: basePersonal.email || "",
    linkedin: basePersonal.linkedin || "",
  };

  const baseExperience = Array.isArray(base.experience) ? base.experience : [];
  const tailoredExperience = Array.isArray(tailored.experience)
    ? tailored.experience
    : [];

  const experience: ResumeData["experience"] = baseExperience.map((orig, idx) => {
    const matched =
      tailoredExperience.find(
        (t) =>
          t.organization &&
          orig.organization &&
          t.organization.toLowerCase().includes(orig.organization.toLowerCase().slice(0, 8))
      ) || tailoredExperience[idx];

    const defaultSubtitle =
      orig.organization?.toLowerCase().includes("8200") && !orig.roleSubtitle
        ? "Combat Soldier -> Technology Lead, R&D and Cyber Solutions"
        : orig.roleSubtitle;

    return {
      organization: orig.organization || matched?.organization || "",
      roleSubtitle: defaultSubtitle,
      period: orig.period || matched?.period || "",
      highlights:
        matched && Array.isArray(matched.highlights) && matched.highlights.length > 0
          ? matched.highlights.map(String)
          : (orig.highlights || []).map(String),
    };
  });

  const baseProjects = Array.isArray(base.projects) ? base.projects : [];
  const tailoredProjects = Array.isArray(tailored.projects) ? tailored.projects : [];

  const projects: ResumeData["projects"] = baseProjects.map((orig, idx) => {
    const matched =
      tailoredProjects.find(
        (p) =>
          p.title &&
          orig.title &&
          p.title.toLowerCase().includes(orig.title.toLowerCase().slice(0, 10))
      ) || tailoredProjects[idx];

    return {
      title: orig.title || matched?.title || "",
      year: orig.year || 2024,
      context: orig.context || "",
      grade: orig.grade,
      highlights:
        matched && Array.isArray(matched.highlights) && matched.highlights.length > 0
          ? matched.highlights.map(String)
          : (orig.highlights || []).map(String),
    };
  });

  const education: ResumeData["education"] = (
    Array.isArray(base.education) ? base.education : []
  ).map((e) => ({
    degree: e.degree || "",
    institution: e.institution || "",
    graduationYear: e.graduationYear || 2024,
    specialization: e.specialization || "",
    coursework: e.coursework,
  }));

  const baseSkills = base.skills ?? {};
  const skills: ResumeData["skills"] = {
    primary:
      tailored.skills?.primary?.length > 0
        ? tailored.skills.primary.map(String)
        : [
            ...(baseSkills.communicationsAndSystems || []),
            ...(baseSkills.primary || []),
          ],
    tools:
      tailored.skills?.tools?.length > 0
        ? tailored.skills.tools.map(String)
        : [
            ...(baseSkills.programmingAndTools || []),
            ...(baseSkills.tools || []),
          ],
    secondary:
      tailored.skills?.secondary?.length > 0
        ? tailored.skills.secondary.map(String)
        : [
            ...(baseSkills.hardwareAndLab || []),
            ...(baseSkills.secondary || []),
          ],
  };

  const languages: ResumeData["languages"] = (
    Array.isArray(base.languages) ? base.languages : []
  ).map((l) => ({
    language: l.language || "",
    proficiency: l.proficiency || "",
  }));

  const volunteering: ResumeData["volunteering"] = (
    Array.isArray(base.volunteering) ? base.volunteering : []
  ).map((v) => ({
    role: v.role || "",
    organization: v.organization || "",
    year: v.year || 2020,
    description: v.description || "",
  }));

  return {
    personalInfo,
    summary: tailored.summary?.trim() || base.summary || "",
    experience,
    education,
    skills,
    projects,
    languages,
    volunteering,
  };
}
