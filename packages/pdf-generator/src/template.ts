import type { ResumeData } from "./generator";

export function resumeTemplate(data: ResumeData): string {
  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body {
      font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
      font-size: 10pt;
      line-height: 1.4;
      color: #1a1a1a;
    }
    .header {
      text-align: center;
      border-bottom: 2px solid #2563eb;
      padding-bottom: 10px;
      margin-bottom: 14px;
    }
    .header h1 {
      font-size: 20pt;
      font-weight: 700;
      color: #1a1a1a;
      letter-spacing: 1px;
      text-transform: uppercase;
    }
    .header .title {
      font-size: 10pt;
      color: #4b5563;
      margin-top: 2px;
    }
    .header .contact {
      font-size: 9pt;
      color: #6b7280;
      margin-top: 6px;
    }
    .header .contact a { color: #2563eb; text-decoration: none; }
    .section { margin-bottom: 12px; }
    .section-title {
      font-size: 11pt;
      font-weight: 700;
      color: #2563eb;
      text-transform: uppercase;
      letter-spacing: 0.5px;
      border-bottom: 1px solid #e5e7eb;
      padding-bottom: 3px;
      margin-bottom: 8px;
    }
    .entry { margin-bottom: 8px; }
    .entry-header {
      display: flex;
      justify-content: space-between;
      align-items: baseline;
    }
    .entry-title { font-weight: 700; font-size: 10pt; }
    .entry-subtitle { font-style: italic; color: #4b5563; font-size: 9.5pt; }
    .entry-date { font-size: 9pt; color: #6b7280; }
    ul { padding-left: 18px; margin-top: 3px; }
    li { margin-bottom: 2px; font-size: 9.5pt; }
    .skills-grid {
      display: grid;
      grid-template-columns: 140px 1fr;
      gap: 4px 10px;
      font-size: 9.5pt;
    }
    .skills-label { font-weight: 600; color: #374151; }
    .languages { font-size: 9.5pt; }
  </style>
</head>
<body>
  <div class="header">
    <h1>${data.personalInfo.fullName}</h1>
    <div class="title">${data.personalInfo.title}</div>
    <div class="contact">
      ${data.personalInfo.phone} &nbsp;|&nbsp;
      <a href="mailto:${data.personalInfo.email}">${data.personalInfo.email}</a> &nbsp;|&nbsp;
      <a href="${data.personalInfo.linkedin}">LinkedIn</a>
    </div>
  </div>

  <div class="section">
    <div class="section-title">Summary</div>
    <p style="font-size: 9.5pt;">${data.summary}</p>
  </div>

  <div class="section">
    <div class="section-title">Experience</div>
    ${data.experience
      .map(
        (exp) => `
      <div class="entry">
        <div class="entry-header">
          <span class="entry-title">${exp.organization}</span>
          <span class="entry-date">${exp.period}</span>
        </div>
        <ul>
          ${exp.highlights.map((h) => `<li>${h}</li>`).join("")}
        </ul>
      </div>
    `
      )
      .join("")}
  </div>

  <div class="section">
    <div class="section-title">Education</div>
    ${data.education
      .map(
        (edu) => `
      <div class="entry">
        <div class="entry-header">
          <span class="entry-title">${edu.degree}</span>
          <span class="entry-date">${edu.graduationYear}</span>
        </div>
        <div class="entry-subtitle">${edu.institution}</div>
        <div style="font-size: 9pt; color: #4b5563; margin-top: 2px;">Specialization: ${edu.specialization}</div>
      </div>
    `
      )
      .join("")}
  </div>

  ${
    data.projects && data.projects.length > 0
      ? `
  <div class="section">
    <div class="section-title">Projects</div>
    ${data.projects
      .map(
        (proj) => `
      <div class="entry">
        <div class="entry-header">
          <span class="entry-title">${proj.title}</span>
          <span class="entry-date">${proj.year}${proj.grade ? ` — Grade: ${proj.grade}` : ""}</span>
        </div>
        <div class="entry-subtitle">${proj.context}</div>
        <ul>
          ${proj.highlights.map((h) => `<li>${h}</li>`).join("")}
        </ul>
      </div>
    `
      )
      .join("")}
  </div>
  `
      : ""
  }

  <div class="section">
    <div class="section-title">Skills</div>
    <div class="skills-grid">
      <span class="skills-label">Primary:</span>
      <span>${data.skills.primary.join(", ")}</span>
      <span class="skills-label">Tools:</span>
      <span>${data.skills.tools.join(", ")}</span>
      <span class="skills-label">Additional:</span>
      <span>${data.skills.secondary.join(", ")}</span>
    </div>
  </div>

  <div class="section">
    <div class="section-title">Languages</div>
    <div class="languages">
      ${data.languages.map((l) => `${l.language} (${l.proficiency})`).join(" &nbsp;|&nbsp; ")}
    </div>
  </div>

  ${
    data.volunteering && data.volunteering.length > 0
      ? `
  <div class="section">
    <div class="section-title">Volunteering</div>
    ${data.volunteering
      .map(
        (v) => `
      <div class="entry">
        <div class="entry-header">
          <span class="entry-title">${v.role}, ${v.organization}</span>
          <span class="entry-date">${v.year}</span>
        </div>
        <p style="font-size: 9pt; margin-top: 2px;">${v.description}</p>
      </div>
    `
      )
      .join("")}
  </div>
  `
      : ""
  }
</body>
</html>`;
}
