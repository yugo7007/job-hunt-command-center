import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from "pdf-lib";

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
    roleSubtitle?: string;
    period: string;
    highlights: string[];
  }[];
  education: {
    degree: string;
    institution: string;
    graduationYear: number;
    specialization: string;
    coursework?: {
      communicationsAndSignals?: string[];
      rfAndCircuits?: string[];
      softwareAndData?: string[];
    };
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

const PAGE_WIDTH = 595.28; // A4 width in pt
const PAGE_HEIGHT = 841.89; // A4 height in pt
const MARGIN_X = 36;
const MARGIN_TOP = 32;
const MARGIN_BOTTOM = 30;
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN_X * 2;

const COLOR_NAVY = rgb(0.106, 0.212, 0.365); // #1B365D matching original resume
const COLOR_DARK = rgb(0.08, 0.08, 0.1);
const COLOR_MUTED = rgb(0.32, 0.36, 0.42);

/**
 * Normalizes text for WinAnsi encoding used by PDF StandardFonts,
 * preserving bullet (\u2022) and standard Latin-1 characters.
 */
function sanitizeWinAnsi(input: string): string {
  if (!input) return "";
  return input
    .replace(/→/g, "->")
    .replace(/←/g, "<-")
    .replace(/[–—]/g, "-")
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[^\x20-\x7E\xA0-\xFF\u2022]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function wrapLines(text: string, font: PDFFont, size: number, maxWidth: number): string[] {
  const clean = sanitizeWinAnsi(text);
  if (!clean) return [];

  const words = clean.split(" ");
  const lines: string[] = [];
  let current = "";

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (font.widthOfTextAtSize(candidate, size) <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines;
}

export class PDFGenerator {
  async generateResumePDF(data: ResumeData): Promise<Buffer> {
    const pdfDoc = await PDFDocument.create();
    pdfDoc.setTitle(`${sanitizeWinAnsi(data.personalInfo.fullName)} - Resume`);
    pdfDoc.setAuthor(sanitizeWinAnsi(data.personalInfo.fullName));
    pdfDoc.setCreator("Job Hunt Command Center");

    const fontRegular = await pdfDoc.embedFont(StandardFonts.TimesRoman);
    const fontBold = await pdfDoc.embedFont(StandardFonts.TimesRomanBold);
    const fontItalic = await pdfDoc.embedFont(StandardFonts.TimesRomanItalic);

    let page: PDFPage = pdfDoc.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
    let y = PAGE_HEIGHT - MARGIN_TOP;

    const ensureSpace = (neededHeight: number) => {
      if (y - neededHeight < MARGIN_BOTTOM) {
        page = pdfDoc.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
        y = PAGE_HEIGHT - MARGIN_TOP;
      }
    };

    const drawCentered = (
      text: string,
      font: PDFFont,
      size: number,
      color: ReturnType<typeof rgb>
    ) => {
      const clean = sanitizeWinAnsi(text);
      if (!clean) return;
      const width = font.widthOfTextAtSize(clean, size);
      page.drawText(clean, {
        x: Math.max(MARGIN_X, (PAGE_WIDTH - width) / 2),
        y,
        size,
        font,
        color,
      });
    };

    const drawSectionHeader = (title: string) => {
      ensureSpace(22);
      y -= 6;
      page.drawText(sanitizeWinAnsi(title).toUpperCase(), {
        x: MARGIN_X,
        y,
        size: 10.2,
        font: fontBold,
        color: COLOR_NAVY,
      });
      y -= 3.5;
      page.drawLine({
        start: { x: MARGIN_X, y },
        end: { x: PAGE_WIDTH - MARGIN_X, y },
        thickness: 0.8,
        color: COLOR_NAVY,
      });
      y -= 11.5;
    };

    const drawEntryHeader = (left: string, right?: string) => {
      ensureSpace(15);
      const cleanLeft = sanitizeWinAnsi(left);
      const cleanRight = sanitizeWinAnsi(right || "");

      page.drawText(cleanLeft, {
        x: MARGIN_X,
        y,
        size: 9.8,
        font: fontBold,
        color: COLOR_DARK,
      });

      if (cleanRight) {
        const rightWidth = fontItalic.widthOfTextAtSize(cleanRight, 9);
        page.drawText(cleanRight, {
          x: PAGE_WIDTH - MARGIN_X - rightWidth,
          y,
          size: 9,
          font: fontItalic,
          color: COLOR_MUTED,
        });
      }
      y -= 11.5;
    };

    const drawParagraph = (
      text: string,
      font: PDFFont,
      size: number,
      color: ReturnType<typeof rgb>,
      indent = 0
    ) => {
      const lines = wrapLines(text, font, size, CONTENT_WIDTH - indent);
      for (const line of lines) {
        ensureSpace(size + 2.8);
        page.drawText(line, {
          x: MARGIN_X + indent,
          y,
          size,
          font,
          color,
        });
        y -= size + 2.6;
      }
    };

    const drawInlineLabeledLine = (label: string, body: string, size = 9.1, indent = 0) => {
      const cleanLabel = sanitizeWinAnsi(label) + " ";
      const cleanBody = sanitizeWinAnsi(body);
      if (!cleanBody) return;

      const labelWidth = fontBold.widthOfTextAtSize(cleanLabel, size);
      const firstLineMax = CONTENT_WIDTH - indent - labelWidth;
      const words = cleanBody.split(" ");

      let firstLine = "";
      let idx = 0;
      while (idx < words.length) {
        const candidate = firstLine ? `${firstLine} ${words[idx]}` : words[idx];
        if (fontRegular.widthOfTextAtSize(candidate, size) <= firstLineMax) {
          firstLine = candidate;
          idx++;
        } else {
          break;
        }
      }

      ensureSpace(size + 3);
      page.drawText(cleanLabel, {
        x: MARGIN_X + indent,
        y,
        size,
        font: fontBold,
        color: COLOR_DARK,
      });

      if (firstLine) {
        page.drawText(firstLine, {
          x: MARGIN_X + indent + labelWidth,
          y,
          size,
          font: fontRegular,
          color: COLOR_DARK,
        });
      }
      y -= size + 2.6;

      const rest = words.slice(idx).join(" ");
      if (rest) {
        drawParagraph(rest, fontRegular, size, COLOR_DARK, indent);
      }
    };

    const drawBullet = (text: string, labeledPrefix?: string) => {
      const size = 9.1;
      const bulletIndent = 10;
      const textIndent = 20;

      if (labeledPrefix) {
        const cleanLabel = sanitizeWinAnsi(labeledPrefix) + " ";
        const cleanBody = sanitizeWinAnsi(text);
        const labelWidth = fontBold.widthOfTextAtSize(cleanLabel, size);
        const firstLineMax = CONTENT_WIDTH - textIndent - labelWidth;
        const words = cleanBody.split(" ");
        let firstLine = "";
        let idx = 0;
        while (idx < words.length) {
          const candidate = firstLine ? `${firstLine} ${words[idx]}` : words[idx];
          if (fontRegular.widthOfTextAtSize(candidate, size) <= firstLineMax) {
            firstLine = candidate;
            idx++;
          } else {
            break;
          }
        }

        ensureSpace(size + 3);
        page.drawText("\u2022", {
          x: MARGIN_X + bulletIndent,
          y,
          size,
          font: fontBold,
          color: COLOR_DARK,
        });
        page.drawText(cleanLabel, {
          x: MARGIN_X + textIndent,
          y,
          size,
          font: fontBold,
          color: COLOR_DARK,
        });
        if (firstLine) {
          page.drawText(firstLine, {
            x: MARGIN_X + textIndent + labelWidth,
            y,
            size,
            font: fontRegular,
            color: COLOR_DARK,
          });
        }
        y -= size + 2.5;
        const rest = words.slice(idx).join(" ");
        if (rest) {
          drawParagraph(rest, fontRegular, size, COLOR_DARK, textIndent);
        }
        return;
      }

      const lines = wrapLines(text, fontRegular, size, CONTENT_WIDTH - textIndent);
      if (lines.length === 0) return;
      ensureSpace(lines.length * (size + 2.5));

      page.drawText("\u2022", {
        x: MARGIN_X + bulletIndent,
        y,
        size,
        font: fontBold,
        color: COLOR_DARK,
      });

      for (let i = 0; i < lines.length; i++) {
        ensureSpace(size + 2.6);
        page.drawText(lines[i], {
          x: MARGIN_X + textIndent,
          y,
          size,
          font: fontRegular,
          color: COLOR_DARK,
        });
        y -= size + 2.5;
      }
      y -= 1;
    };

    // Header matching original serif resume
    drawCentered(data.personalInfo.fullName.toUpperCase(), fontBold, 20, COLOR_NAVY);
    y -= 15;
    drawCentered(data.personalInfo.title, fontRegular, 10, COLOR_MUTED);
    y -= 12;
    const contactParts = [
      data.personalInfo.phone,
      data.personalInfo.email,
      data.personalInfo.linkedin.replace(/^https?:\/\//i, ""),
    ].filter(Boolean);
    drawCentered(contactParts.join("  |  "), fontRegular, 9, COLOR_DARK);
    y -= 6.5;
    page.drawLine({
      start: { x: MARGIN_X, y },
      end: { x: PAGE_WIDTH - MARGIN_X, y },
      thickness: 1.1,
      color: COLOR_NAVY,
    });
    y -= 5;

    // SUMMARY
    if (data.summary) {
      drawSectionHeader("Summary");
      drawParagraph(data.summary, fontRegular, 9.2, COLOR_DARK);
    }

    // EDUCATION (matches original order: Summary -> Education -> Experience -> Project -> Skills -> Volunteering)
    if (data.education.length > 0) {
      drawSectionHeader("Education");
      for (const edu of data.education) {
        drawEntryHeader(
          edu.degree,
          edu.graduationYear ? `Graduated ${edu.graduationYear}` : ""
        );
        const subtitle = [
          edu.institution,
          edu.specialization ? `Specialization: ${edu.specialization}` : "",
        ]
          .filter(Boolean)
          .join(" - ");
        if (subtitle) {
          drawParagraph(subtitle, fontItalic, 9, COLOR_MUTED);
        }

        if (edu.coursework) {
          if (edu.coursework.communicationsAndSignals?.length) {
            drawBullet(
              edu.coursework.communicationsAndSignals.join(", "),
              "Communications & Signals:"
            );
          }
          if (edu.coursework.rfAndCircuits?.length) {
            drawBullet(
              edu.coursework.rfAndCircuits.join(", "),
              "RF & Circuits Foundations:"
            );
          }
          if (edu.coursework.softwareAndData?.length) {
            drawBullet(edu.coursework.softwareAndData.join(", "), "Software & Data:");
          }
        }
        y -= 1;
      }
    }

    // EXPERIENCE
    if (data.experience.length > 0) {
      drawSectionHeader("Experience");
      for (const exp of data.experience) {
        drawEntryHeader(exp.organization, exp.period);
        if (exp.roleSubtitle) {
          drawParagraph(exp.roleSubtitle, fontItalic, 9, COLOR_MUTED);
        }
        for (const h of exp.highlights) {
          drawBullet(h);
        }
        y -= 1;
      }
    }

    // PROJECT
    if (data.projects && data.projects.length > 0) {
      drawSectionHeader("Project");
      for (const proj of data.projects) {
        drawEntryHeader(proj.title, proj.year ? String(proj.year) : "");
        const contextLine = [
          proj.context,
          proj.grade ? `Grade: ${proj.grade}` : "",
        ]
          .filter(Boolean)
          .join(" - ");
        if (contextLine) {
          drawParagraph(contextLine, fontItalic, 9, COLOR_MUTED);
        }
        for (const h of proj.highlights) {
          drawBullet(h);
        }
        y -= 1;
      }
    }

    // SKILLS (including inline Languages line matching original single-page layout)
    drawSectionHeader("Skills");
    if (data.skills.primary?.length) {
      drawInlineLabeledLine("Communications & Systems:", data.skills.primary.join(", "));
    }
    if (data.skills.tools?.length) {
      drawInlineLabeledLine("Programming & Tools:", data.skills.tools.join(", "));
    }
    if (data.skills.secondary?.length) {
      drawInlineLabeledLine("Hardware & Lab:", data.skills.secondary.join(", "));
    }
    if (data.languages && data.languages.length > 0) {
      drawInlineLabeledLine(
        "Languages:",
        data.languages.map((l) => `${l.language} (${l.proficiency})`).join(", ")
      );
    }

    // VOLUNTEERING
    if (data.volunteering && data.volunteering.length > 0) {
      drawSectionHeader("Volunteering");
      for (const v of data.volunteering) {
        drawInlineLabeledLine(
          `${v.role}, ${v.organization} (${v.year}) -`,
          v.description,
          9.1
        );
      }
    }

    const bytes = await pdfDoc.save();
    return Buffer.from(bytes);
  }
}
