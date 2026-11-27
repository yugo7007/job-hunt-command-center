import type { ResumeData } from "./generator";

export function resumeTemplate(data: ResumeData): string {
  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body {
      font-family: Georgia, 'Times New Roman', serif;
      font-size: 9.5pt;
      line-height: 1.35;
      color: #141418;
      padding: 28px 34px;
      max-width: 794px;
      margin: 0 auto;
      background: #ffffff;
    }
    .header {
      text-align: center;
      border-bottom: 1.5px solid #1B365D;
      padding-bottom: 8px;
      margin-bottom: 10px;
    }
    .header h1 {
      font-size: 20pt;
      font-weight: 700;
      color: #1B365D;
      letter-spacing: 0.8px;
      text-transform: uppercase;
    }
    .header .title {
      font-size: 10pt;
      color: #4b5563;
      margin-top: 2px;
    }
    .header .contact {
      font-size: 9pt;
      color: #1f2937;
      margin-top: 4px;
    }
    .header .contact a { color: #1B365D; text-decoration: underline; }
    .section { margin-bottom: 9px; }
    .section-title {
      font-size: 10.2pt;
      font-weight: 700;
      color: #1B365D;
      text-transform: uppercase;
      letter-spacing: 0.4px;
      border-bottom: 1px solid #1B365D;
      padding-bottom: 2px;
      margin-bottom: 6px;
    }
    .entry { margin-bottom: 6px; }
    .entry-header {
      display: flex;
      justify-content: space-between;
      align-items: baseline;
    }
    .entry-title { font-weight: 700; font-size: 9.8pt; }
    .entry-subtitle { font-style: italic; color: #4b5563; font-size: 9pt; }
    .entry-date { font-style: italic; font-size: 9pt; color: #4b5563; }
    ul { padding-left: 18px; margin-top: 2px; }
    li { margin-bottom: 2px; font-size: 9.1pt; }
    .skill-line { font-size: 9.1pt; margin-bottom: 2px; }
  </style>
</head>
<body>
  <div class="header">
    <h1>${data.personalInfo.fullName}</h1>
    <div class="title">${data.personalInfo.title}</div>
    <div class="contact">
      ${data.personalInfo.phone} &nbsp;|&nbsp;
      <a href="mailto:${data.personalInfo.email}">${data.personalInfo.email}</a> &nbsp;|&nbsp;
      <a href="${data.personalInfo.linkedin}">${data.personalInfo.linkedin.replace(/^https?:\/\//i, "")}</a>
    </div>
  </div>

  <div class="section">
    <div class="section-title">Summary</div>
    <p style="font-size: 9.2pt;">${data.summary}</p>
  </div>

  <div class="section">
    <div class="section-title">Education</div>
    ${data.education
      .map(
        (edu) => `
      <div class="entry">
        <div class="entry-header">
          <span class="entry-title">${edu.degree}</span>
          <span class="entry-date">Graduated ${edu.graduationYear}</span>
        </div>
        <div class="entry-subtitle">${edu.institution}${edu.specialization ? ` — Specialization: ${edu.specialization}` : ""}</div>
        ${
          edu.coursework
            ? `<ul>
                ${edu.coursework.communicationsAndSignals?.length ? `<li><strong>Communications &amp; Signals:</strong> ${edu.coursework.communicationsAndSignals.join(", ")}</li>` : ""}
                ${edu.coursework.rfAndCircuits?.length ? `<li><strong>RF &amp; Circuits Foundations:</strong> ${edu.coursework.rfAndCircuits.join(", ")}</li>` : ""}
                ${edu.coursework.softwareAndData?.length ? `<li><strong>Software &amp; Data:</strong> ${edu.coursework.softwareAndData.join(", ")}</li>` : ""}
              </ul>`
            : ""
        }
      </div>
    `
      )
      .join("")}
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
        ${exp.roleSubtitle ? `<div class="entry-subtitle">${exp.roleSubtitle}</div>` : ""}
        <ul>
          ${exp.highlights.map((h) => `<li>${h}</li>`).join("")}
        </ul>
      </div>
    `
      )
      .join("")}
  </div>

  ${
    data.projects && data.projects.length > 0
      ? `
  <div class="section">
    <div class="section-title">Project</div>
    ${data.projects
      .map(
        (proj) => `
      <div class="entry">
        <div class="entry-header">
          <span class="entry-title">${proj.title}</span>
          <span class="entry-date">${proj.year}</span>
        </div>
        <div class="entry-subtitle">${proj.context}${proj.grade ? ` — Grade: ${proj.grade}` : ""}</div>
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
    ${data.skills.primary?.length ? `<div class="skill-line"><strong>Communications &amp; Systems:</strong> ${data.skills.primary.join(", ")}</div>` : ""}
    ${data.skills.tools?.length ? `<div class="skill-line"><strong>Programming &amp; Tools:</strong> ${data.skills.tools.join(", ")}</div>` : ""}
    ${data.skills.secondary?.length ? `<div class="skill-line"><strong>Hardware &amp; Lab:</strong> ${data.skills.secondary.join(", ")}</div>` : ""}
    ${data.languages?.length ? `<div class="skill-line"><strong>Languages:</strong> ${data.languages.map((l) => `${l.language} (${l.proficiency})`).join(", ")}</div>` : ""}
  </div>

  ${
    data.volunteering && data.volunteering.length > 0
      ? `
  <div class="section">
    <div class="section-title">Volunteering</div>
    ${data.volunteering
      .map(
        (v) => `
      <div class="skill-line">
        <strong>${v.role}, ${v.organization} (${v.year})</strong> — ${v.description}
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
