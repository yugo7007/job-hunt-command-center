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

const PAGE_WIDTH = 595.28; // A4 width in pt
const PAGE_HEIGHT = 841.89; // A4 height in pt
const MARGIN_X = 42;
const MARGIN_TOP = 38;
const MARGIN_BOTTOM = 36;
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN_X * 2;

const COLOR_NAVY = rgb(0.118, 0.227, 0.373); // #1E3A5F
const COLOR_DARK = rgb(0.1, 0.1, 0.12);
const COLOR_MUTED = rgb(0.35, 0.38, 0.43);
const COLOR_LINE = rgb(0.82, 0.85, 0.89);

/**
 * Normalizes text for WinAnsi encoding used by PDF StandardFonts.
 */
function sanitizeWinAnsi(input: string): string {
  if (!input) return "";
  return input
    .replace(/→/g, "->")
    .replace(/←/g, "<-")
    .replace(/[–—]/g, "-")
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/•/g, "-")
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, " ")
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

    const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);
    const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
    const fontItalic = await pdfDoc.embedFont(StandardFonts.HelveticaOblique);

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
      ensureSpace(24);
      y -= 8;
      page.drawText(sanitizeWinAnsi(title).toUpperCase(), {
        x: MARGIN_X,
        y,
        size: 10,
        font: fontBold,
        color: COLOR_NAVY,
      });
      y -= 4;
      page.drawLine({
        start: { x: MARGIN_X, y },
        end: { x: PAGE_WIDTH - MARGIN_X, y },
        thickness: 0.75,
        color: COLOR_NAVY,
      });
      y -= 12;
    };

    const drawEntryHeader = (left: string, right?: string) => {
      ensureSpace(16);
      const cleanLeft = sanitizeWinAnsi(left);
      const cleanRight = sanitizeWinAnsi(right || "");

      page.drawText(cleanLeft, {
        x: MARGIN_X,
        y,
        size: 9.5,
        font: fontBold,
        color: COLOR_DARK,
      });

      if (cleanRight) {
        const rightWidth = fontItalic.widthOfTextAtSize(cleanRight, 8.8);
        page.drawText(cleanRight, {
          x: PAGE_WIDTH - MARGIN_X - rightWidth,
          y,
          size: 8.8,
          font: fontItalic,
          color: COLOR_MUTED,
        });
      }
      y -= 12;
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
        ensureSpace(size + 3);
        page.drawText(line, {
          x: MARGIN_X + indent,
          y,
          size,
          font,
          color,
        });
        y -= size + 3.2;
      }
    };

    const drawBullet = (text: string) => {
      const size = 8.9;
      const lines = wrapLines(text, fontRegular, size, CONTENT_WIDTH - 14);
      if (lines.length === 0) return;
      ensureSpace(lines.length * (size + 2.8));

      page.drawText("-", {
        x: MARGIN_X + 4,
        y,
        size,
        font: fontBold,
        color: COLOR_NAVY,
      });

      for (let i = 0; i < lines.length; i++) {
        ensureSpace(size + 3);
        page.drawText(lines[i], {
          x: MARGIN_X + 14,
          y,
          size,
          font: fontRegular,
          color: COLOR_DARK,
        });
        y -= size + 2.8;
      }
      y -= 1.5;
    };

    // Header
    drawCentered(data.personalInfo.fullName.toUpperCase(), fontBold, 17, COLOR_NAVY);
    y -= 14;
    drawCentered(data.personalInfo.title, fontRegular, 9.5, COLOR_MUTED);
    y -= 12;
    const contactParts = [
      data.personalInfo.phone,
      data.personalInfo.email,
      data.personalInfo.linkedin.replace(/^https?:\/\//i, ""),
    ].filter(Boolean);
    drawCentered(contactParts.join("  |  "), fontRegular, 8.6, COLOR_DARK);
    y -= 7;
    page.drawLine({
      start: { x: MARGIN_X, y },
      end: { x: PAGE_WIDTH - MARGIN_X, y },
      thickness: 1.2,
      color: COLOR_NAVY,
    });
    y -= 6;

    // Summary
    if (data.summary) {
      drawSectionHeader("Summary");
      drawParagraph(data.summary, fontRegular, 9, COLOR_DARK);
    }

    // Education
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
          drawParagraph(subtitle, fontItalic, 8.8, COLOR_MUTED);
        }
        y -= 2;
      }
    }

    // Experience
    if (data.experience.length > 0) {
      drawSectionHeader("Experience");
      for (const exp of data.experience) {
        drawEntryHeader(exp.organization, exp.period);
        for (const h of exp.highlights) {
          drawBullet(h);
        }
        y -= 2;
      }
    }

    // Projects
    if (data.projects && data.projects.length > 0) {
      drawSectionHeader("Projects");
      for (const proj of data.projects) {
        drawEntryHeader(proj.title, proj.year ? String(proj.year) : "");
        const contextLine = [
          proj.context,
          proj.grade ? `Grade: ${proj.grade}` : "",
        ]
          .filter(Boolean)
          .join(" - ");
        if (contextLine) {
          drawParagraph(contextLine, fontItalic, 8.7, COLOR_MUTED);
        }
        for (const h of proj.highlights) {
          drawBullet(h);
        }
        y -= 2;
      }
    }

    // Skills
    drawSectionHeader("Skills");
    const skillRows = [
      { label: "Core & Systems:", items: data.skills.primary },
      { label: "Programming & Tools:", items: data.skills.tools },
      { label: "Hardware & Lab:", items: data.skills.secondary },
    ].filter((r) => r.items && r.items.length > 0);

    for (const row of skillRows) {
      const combined = `${row.label} ${row.items.join(", ")}`;
      const labelWidth = fontBold.widthOfTextAtSize(row.label + " ", 8.8);
      const firstLineMax = CONTENT_WIDTH - labelWidth;
      const valueText = sanitizeWinAnsi(row.items.join(", "));
      const wrapped = wrapLines(valueText, fontRegular, 8.8, CONTENT_WIDTH);

      if (wrapped.length > 0) {
        ensureSpace(14);
        const firstFit = wrapLines(valueText, fontRegular, 8.8, firstLineMax);
        page.drawText(row.label, {
          x: MARGIN_X,
          y,
          size: 8.8,
          font: fontBold,
          color: COLOR_DARK,
        });
        if (firstFit.length > 0) {
          page.drawText(firstFit[0], {
            x: MARGIN_X + labelWidth,
            y,
            size: 8.8,
            font: fontRegular,
            color: COLOR_DARK,
          });
          y -= 12;
          const remainingText = valueText.slice(firstFit[0].length).trim();
          if (remainingText) {
            drawParagraph(remainingText, fontRegular, 8.8, COLOR_DARK, 10);
          }
        } else {
          y -= 12;
          drawParagraph(combined, fontRegular, 8.8, COLOR_DARK);
        }
      }
    }

    // Languages
    if (data.languages && data.languages.length > 0) {
      drawSectionHeader("Languages");
      drawParagraph(
        data.languages.map((l) => `${l.language} (${l.proficiency})`).join("  |  "),
        fontRegular,
        8.8,
        COLOR_DARK
      );
    }

    // Volunteering
    if (data.volunteering && data.volunteering.length > 0) {
      drawSectionHeader("Volunteering");
      for (const v of data.volunteering) {
        drawParagraph(
          `${v.role}, ${v.organization} (${v.year}) - ${v.description}`,
          fontRegular,
          8.8,
          COLOR_DARK
        );
      }
    }

    // Subtle footer divider omitted unless needed; keep COLOR_LINE referenced cleanly
    void COLOR_LINE;

    const bytes = await pdfDoc.save();
    return Buffer.from(bytes);
  }
}
