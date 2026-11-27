export interface TelegramInlineButton {
  text: string;
  callback_data?: string;
  url?: string;
}

export interface SendMessageOptions {
  parseMode?: "HTML" | "Markdown";
  replyMarkup?: {
    inline_keyboard: TelegramInlineButton[][];
  };
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

/**
 * Telegram notification sender using the pure HTTP Bot API (serverless-safe).
 */
export class TelegramNotifier {
  private chatId: string;
  private baseUrl: string;

  constructor(botToken: string, chatId: string) {
    this.chatId = chatId;
    this.baseUrl = `https://api.telegram.org/bot${botToken}`;
  }

  private async sendRequest(
    method: string,
    body: Record<string, unknown>
  ): Promise<{ ok?: boolean; description?: string; result?: unknown }> {
    const response = await fetch(`${this.baseUrl}/${method}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    return (await response.json()) as {
      ok?: boolean;
      description?: string;
      result?: unknown;
    };
  }

  async sendMessage(text: string, options: SendMessageOptions = {}): Promise<void> {
    const payload: Record<string, unknown> = {
      chat_id: this.chatId,
      text,
      parse_mode: options.parseMode ?? "HTML",
    };
    if (options.replyMarkup) {
      payload.reply_markup = options.replyMarkup;
    }
    const res = await this.sendRequest("sendMessage", payload);
    if (!res.ok) {
      throw new Error(res.description || "Telegram sendMessage failed");
    }
  }

  async answerCallbackQuery(callbackQueryId: string, text?: string): Promise<void> {
    await this.sendRequest("answerCallbackQuery", {
      callback_query_id: callbackQueryId,
      ...(text ? { text } : {}),
    });
  }

  async setWebhook(webhookUrl: string, secretToken?: string): Promise<unknown> {
    const payload: Record<string, unknown> = { url: webhookUrl };
    if (secretToken) {
      payload.secret_token = secretToken;
    }
    const res = await this.sendRequest("setWebhook", payload);
    if (!res.ok) {
      throw new Error(res.description || "Telegram setWebhook failed");
    }
    return res.result;
  }

  private buildJobActionKeyboard(
    jobId?: string,
    sourceUrl?: string
  ): { inline_keyboard: TelegramInlineButton[][] } | undefined {
    const rows: TelegramInlineButton[][] = [];
    if (jobId) {
      rows.push([
        { text: "✅ Apply", callback_data: `apply:${jobId}` },
        { text: "📝 Tailor Resume", callback_data: `resume:${jobId}` },
        { text: "✖ Dismiss", callback_data: `dismiss:${jobId}` },
      ]);
    }
    if (sourceUrl && /^https?:\/\//i.test(sourceUrl)) {
      rows.push([{ text: "🔗 Open Posting", url: sourceUrl }]);
    }
    return rows.length > 0 ? { inline_keyboard: rows } : undefined;
  }

  async sendHotMatch(job: {
    jobId?: string;
    title: string;
    company: string;
    location: string;
    matchScore: number;
    sourceUrl: string;
  }): Promise<void> {
    const message = `🔥 <b>Hot Match Found!</b>

<b>${escapeHtml(job.title)}</b>
🏢 ${escapeHtml(job.company)}
📍 ${escapeHtml(job.location || "Israel")}
⭐ Match Score: <b>${job.matchScore}%</b>`;

    await this.sendMessage(message, {
      replyMarkup: this.buildJobActionKeyboard(job.jobId, job.sourceUrl),
    });
  }

  async sendDailyDigest(stats: {
    newJobs: number;
    topMatches: { title: string; company: string; score: number }[];
    pendingFollowUps: number;
  }): Promise<void> {
    let message = `📋 <b>Daily Digest</b> — ${new Date().toLocaleDateString("en-IL")}

📊 <b>${stats.newJobs}</b> new job(s) found in the last 24h\n`;

    if (stats.topMatches.length > 0) {
      message += `\n🏆 <b>Top Active Matches:</b>\n`;
      for (const match of stats.topMatches) {
        message += `  • ${escapeHtml(match.title)} @ ${escapeHtml(match.company)} (<b>${match.score}%</b>)\n`;
      }
    }

    if (stats.pendingFollowUps > 0) {
      message += `\n⏰ <b>${stats.pendingFollowUps}</b> follow-up(s) due`;
    }

    await this.sendMessage(message);
  }

  async sendTargetCompanyAlert(job: {
    jobId?: string;
    title: string;
    company: string;
    location: string;
    sourceUrl: string;
  }): Promise<void> {
    const message = `🎯 <b>Target Company Alert!</b>

New opening at <b>${escapeHtml(job.company)}</b>:
<b>${escapeHtml(job.title)}</b>
📍 ${escapeHtml(job.location || "Israel")}`;

    await this.sendMessage(message, {
      replyMarkup: this.buildJobActionKeyboard(job.jobId, job.sourceUrl),
    });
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
${stats.topCompanies.map((c) => `  • ${escapeHtml(c)}`).join("\n")}`;

    await this.sendMessage(message);
  }

  async sendFollowUpReminder(application: {
    title: string;
    company: string;
    appliedDaysAgo: number;
  }): Promise<void> {
    const message = `⏰ <b>Follow-up Reminder</b>

You applied to <b>${escapeHtml(application.title)}</b> at <b>${escapeHtml(application.company)}</b> ${application.appliedDaysAgo} day(s) ago.

Consider sending a quick follow-up via your dashboard!`;

    await this.sendMessage(message);
  }

  async sendEmailResponseAlert(data: {
    company: string;
    subject: string;
    preview: string;
  }): Promise<void> {
    const message = `📬 <b>Email Response Detected!</b>

From: <b>${escapeHtml(data.company)}</b>
Subject: ${escapeHtml(data.subject)}
Preview: <i>${escapeHtml(data.preview.substring(0, 140))}</i>`;

    await this.sendMessage(message);
  }
}
