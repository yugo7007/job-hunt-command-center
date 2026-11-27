/**
 * Telegram notification sender using the Bot HTTP API
 */
export class TelegramNotifier {
  private chatId: string;
  private baseUrl: string;

  constructor(botToken: string, chatId: string) {
    this.chatId = chatId;
    this.baseUrl = `https://api.telegram.org/bot${botToken}`;
  }

  private async sendRequest(method: string, body: Record<string, unknown>): Promise<unknown> {
    const response = await fetch(`${this.baseUrl}/${method}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    return response.json();
  }

  async sendMessage(text: string, parseMode: "HTML" | "Markdown" = "HTML"): Promise<void> {
    await this.sendRequest("sendMessage", {
      chat_id: this.chatId,
      text,
      parse_mode: parseMode,
    });
  }

  async sendHotMatch(job: {
    title: string;
    company: string;
    location: string;
    matchScore: number;
    sourceUrl: string;
  }): Promise<void> {
    const message = `🔥 <b>Hot Match Found!</b>

<b>${job.title}</b>
🏢 ${job.company}
📍 ${job.location}
⭐ Match Score: <b>${job.matchScore}%</b>

<a href="${job.sourceUrl}">View Job →</a>`;

    await this.sendMessage(message);
  }

  async sendDailyDigest(stats: {
    newJobs: number;
    topMatches: { title: string; company: string; score: number }[];
    pendingFollowUps: number;
  }): Promise<void> {
    let message = `📋 <b>Daily Digest</b> — ${new Date().toLocaleDateString("en-IL")}

📊 <b>${stats.newJobs}</b> new jobs found today\n`;

    if (stats.topMatches.length > 0) {
      message += `\n🏆 <b>Top Matches:</b>\n`;
      for (const match of stats.topMatches) {
        message += `  • ${match.title} @ ${match.company} (${match.score}%)\n`;
      }
    }

    if (stats.pendingFollowUps > 0) {
      message += `\n⏰ <b>${stats.pendingFollowUps}</b> follow-ups pending`;
    }

    await this.sendMessage(message);
  }

  async sendTargetCompanyAlert(job: {
    title: string;
    company: string;
    location: string;
    sourceUrl: string;
  }): Promise<void> {
    const message = `🎯 <b>Target Company Alert!</b>

New opening at <b>${job.company}</b>:
<b>${job.title}</b>
📍 ${job.location}

<a href="${job.sourceUrl}">View Job →</a>`;

    await this.sendMessage(message);
  }

  async sendWeeklyReport(stats: {
    totalApplications: number;
    newThisWeek: number;
    interviews: number;
    responseRate: number;
    topCompanies: string[];
  }): Promise<void> {
    const message = `📊 <b>Weekly Report</b>

📝 Applications: <b>${stats.totalApplications}</b> total (${stats.newThisWeek} this week)
🎤 Interviews: <b>${stats.interviews}</b>
📬 Response rate: <b>${stats.responseRate}%</b>

🏢 Top companies applied to:
${stats.topCompanies.map((c) => `  • ${c}`).join("\n")}`;

    await this.sendMessage(message);
  }

  async sendFollowUpReminder(application: {
    title: string;
    company: string;
    appliedDaysAgo: number;
  }): Promise<void> {
    const message = `⏰ <b>Follow-up Reminder</b>

You applied to <b>${application.title}</b> at <b>${application.company}</b> ${application.appliedDaysAgo} days ago.

No response yet — consider sending a follow-up!`;

    await this.sendMessage(message);
  }

  async sendEmailResponseAlert(data: {
    company: string;
    subject: string;
    preview: string;
  }): Promise<void> {
    const message = `📬 <b>Email Response Detected!</b>

From: <b>${data.company}</b>
Subject: ${data.subject}
Preview: <i>${data.preview.substring(0, 100)}...</i>`;

    await this.sendMessage(message);
  }
}
