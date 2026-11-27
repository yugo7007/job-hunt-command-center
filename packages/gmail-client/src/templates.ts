/**
 * Email templates for job applications and follow-ups
 */
export class EmailTemplates {
  static applicationFollowUp(data: {
    recipientName: string;
    jobTitle: string;
    company: string;
    applicationDate: string;
    candidateName: string;
  }): { subject: string; body: string } {
    return {
      subject: `Following up: ${data.jobTitle} Application`,
      body: `
        <p>Dear ${data.recipientName},</p>

        <p>I hope this message finds you well. I am writing to follow up on my application
        for the <strong>${data.jobTitle}</strong> position at <strong>${data.company}</strong>,
        submitted on ${data.applicationDate}.</p>

        <p>I remain very interested in this opportunity and would welcome the chance to
        discuss how my background in electrical engineering and systems integration
        could contribute to your team.</p>

        <p>Please let me know if you need any additional information from my end.</p>

        <p>Best regards,<br>${data.candidateName}</p>
      `.trim(),
    };
  }

  static thankYouAfterInterview(data: {
    recipientName: string;
    jobTitle: string;
    company: string;
    candidateName: string;
    specificTopic?: string;
  }): { subject: string; body: string } {
    return {
      subject: `Thank you — ${data.jobTitle} Interview`,
      body: `
        <p>Dear ${data.recipientName},</p>

        <p>Thank you for taking the time to meet with me today regarding the
        <strong>${data.jobTitle}</strong> position at <strong>${data.company}</strong>.</p>

        ${
          data.specificTopic
            ? `<p>I particularly enjoyed our conversation about ${data.specificTopic}, and
            it reinforced my enthusiasm for this role.</p>`
            : `<p>I truly enjoyed learning more about the role and the team, and
            I am excited about the possibility of contributing to your work.</p>`
        }

        <p>Please don't hesitate to reach out if you need any additional information.</p>

        <p>Best regards,<br>${data.candidateName}</p>
      `.trim(),
    };
  }
}
