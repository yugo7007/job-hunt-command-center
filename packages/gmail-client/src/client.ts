import { google, type gmail_v1 } from "googleapis";

/**
 * Gmail API client for sending application emails and tracking responses
 */
export class GmailClient {
  private gmail: gmail_v1.Gmail;

  constructor(clientId: string, clientSecret: string, refreshToken: string) {
    const oauth2Client = new google.auth.OAuth2(clientId, clientSecret);
    oauth2Client.setCredentials({ refresh_token: refreshToken });

    this.gmail = google.gmail({ version: "v1", auth: oauth2Client });
  }

  async sendEmail(to: string, subject: string, body: string): Promise<string | null> {
    const message = [
      `To: ${to}`,
      `Subject: ${subject}`,
      "Content-Type: text/html; charset=utf-8",
      "",
      body,
    ].join("\n");

    const encodedMessage = Buffer.from(message)
      .toString("base64")
      .replace(/\+/g, "-")
      .replace(/\//g, "_")
      .replace(/=+$/, "");

    const result = await this.gmail.users.messages.send({
      userId: "me",
      requestBody: { raw: encodedMessage },
    });

    return result.data.id || null;
  }

  async searchMessages(query: string, maxResults = 10) {
    const result = await this.gmail.users.messages.list({
      userId: "me",
      q: query,
      maxResults,
    });

    return result.data.messages || [];
  }

  async getMessage(messageId: string) {
    const result = await this.gmail.users.messages.get({
      userId: "me",
      id: messageId,
      format: "full",
    });

    return result.data;
  }

  async checkForResponses(sinceHours = 24) {
    const since = new Date(Date.now() - sinceHours * 60 * 60 * 1000);
    const dateStr = since.toISOString().split("T")[0].replace(/-/g, "/");
    const query = `after:${dateStr} -from:me -category:promotions -category:social`;

    return this.searchMessages(query);
  }
}
