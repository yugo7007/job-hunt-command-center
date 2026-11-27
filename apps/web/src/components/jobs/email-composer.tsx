"use client";

import { useEffect, useState } from "react";
import { formatDistanceToNow } from "date-fns";
import { Mail, Send, ChevronDown, ChevronUp, Copy, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import type { EmailThread, JobWithDetails } from "@/lib/types";

interface EmailComposerProps {
  job: JobWithDetails;
}

type TemplateKey = "followup" | "thankyou" | "custom";

function buildTemplate(
  key: TemplateKey,
  job: JobWithDetails
): { subject: string; body: string } {
  if (key === "followup") {
    return {
      subject: `Following up: ${job.title} Application`,
      body: `Hi Hiring Team,\n\nI hope this message finds you well. I am writing to follow up on my application for the ${job.title} position at ${job.company}.\n\nI remain very interested in this opportunity and would welcome the chance to discuss how my background in Electrical & Computer Engineering and systems R&D could contribute to your team.\n\nBest regards,\nYuval Goldner\n+972 54 625 4565`,
    };
  }
  if (key === "thankyou") {
    return {
      subject: `Thank you — ${job.title} Interview`,
      body: `Hi,\n\nThank you for taking the time to speak with me regarding the ${job.title} position at ${job.company}. I truly enjoyed learning more about the role and the team.\n\nPlease don't hesitate to reach out if you need any additional information.\n\nBest regards,\nYuval Goldner`,
    };
  }
  return {
    subject: `${job.title} — Yuval Goldner`,
    body: `Hi,\n\nI'm reaching out regarding the ${job.title} role at ${job.company}.\n\nBest regards,\nYuval Goldner`,
  };
}

export function EmailComposer({ job }: EmailComposerProps) {
  const [open, setOpen] = useState(false);
  const [threads, setThreads] = useState<EmailThread[]>([]);
  const [template, setTemplate] = useState<TemplateKey>("followup");
  const [to, setTo] = useState("");
  const [subject, setSubject] = useState("");
  const [bodyText, setBodyText] = useState("");
  const [sending, setSending] = useState(false);

  useEffect(() => {
    const initial = buildTemplate("followup", job);
    setTemplate("followup");
    setSubject(initial.subject);
    setBodyText(initial.body);
    setTo("");

    if (!job.application_id || !isSupabaseConfigured()) {
      setThreads([]);
      return;
    }

    const supabase = createClient();
    supabase
      .from("email_threads")
      .select("id, application_id, gmail_thread_id, subject, last_message_preview, direction, last_updated")
      .eq("application_id", job.application_id)
      .order("last_updated", { ascending: false })
      .then(({ data }) => {
        setThreads((data as EmailThread[]) || []);
      });
  }, [job]);

  const handleTemplateChange = (next: TemplateKey) => {
    setTemplate(next);
    const built = buildTemplate(next, job);
    setSubject(built.subject);
    setBodyText(built.body);
  };

  const handleSendViaGmail = async () => {
    if (!to.trim() || !subject.trim() || !bodyText.trim()) {
      toast.error("Recipient email, subject, and body are required.");
      return;
    }

    setSending(true);
    try {
      const bodyHtml = bodyText
        .split("\n")
        .map((line) => (line.trim() ? `<p>${line}</p>` : ""))
        .join("");

      const res = await fetch("/api/gmail/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          jobId: job.id,
          applicationId: job.application_id,
          to,
          subject,
          bodyHtml,
        }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok) {
        throw new Error(data.error || "Failed to send email.");
      }
      toast.success(`Email sent to ${to}`);
      setOpen(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to send email.");
    } finally {
      setSending(false);
    }
  };

  const handleCopy = async () => {
    await navigator.clipboard.writeText(`Subject: ${subject}\n\n${bodyText}`);
    toast.success("Email draft copied to clipboard");
  };

  const mailtoHref = `mailto:${encodeURIComponent(to)}?subject=${encodeURIComponent(
    subject
  )}&body=${encodeURIComponent(bodyText)}`;

  return (
    <div className="rounded-lg border border-border bg-surface/80">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="flex w-full items-center justify-between px-3.5 py-2.5 text-xs font-semibold hover:bg-accent/50 rounded-lg"
      >
        <span className="inline-flex items-center gap-1.5">
          <Mail className="h-3.5 w-3.5 text-blue-400" />
          Email &amp; Follow-up ({threads.length} logged)
        </span>
        {open ? (
          <ChevronUp className="h-4 w-4 text-muted-foreground" />
        ) : (
          <ChevronDown className="h-4 w-4 text-muted-foreground" />
        )}
      </button>

      {open && (
        <div className="border-t border-border/80 p-3.5 space-y-3">
          {threads.length > 0 && (
            <div className="space-y-1.5">
              <p className="text-[11px] font-medium text-muted-foreground">Recent Thread Activity</p>
              {threads.map((t) => (
                <div key={t.id} className="rounded-md border border-border/80 bg-card px-2.5 py-1.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium truncate">
                      {t.direction === "inbound" ? "📬 " : "📤 "}
                      {t.subject}
                    </span>
                    <span className="text-[11px] text-muted-foreground whitespace-nowrap">
                      {formatDistanceToNow(new Date(t.last_updated), { addSuffix: true })}
                    </span>
                  </div>
                  <p className="text-[11px] text-muted-foreground truncate mt-0.5">
                    {t.last_message_preview}
                  </p>
                </div>
              ))}
            </div>
          )}

          <div className="grid gap-2 sm:grid-cols-2">
            <div>
              <label className="block text-[11px] font-medium text-muted-foreground mb-1">
                Template
              </label>
              <select
                value={template}
                onChange={(e) => handleTemplateChange(e.target.value as TemplateKey)}
                className="w-full rounded-md border border-input bg-card text-foreground px-2.5 py-1.5 text-xs"
              >
                <option value="followup">Follow-up after applying</option>
                <option value="thankyou">Thank-you after interview</option>
                <option value="custom">Custom</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-medium text-muted-foreground mb-1">
                Recipient Email
              </label>
              <input
                type="email"
                value={to}
                onChange={(e) => setTo(e.target.value)}
                placeholder="recruiter@company.com"
                className="w-full rounded-md border border-input bg-card text-foreground px-2.5 py-1.5 text-xs"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-muted-foreground mb-1">
              Subject
            </label>
            <input
              type="text"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className="w-full rounded-md border border-input bg-card text-foreground px-2.5 py-1.5 text-xs"
            />
          </div>

          <div>
            <label className="block text-[11px] font-medium text-muted-foreground mb-1">
              Message
            </label>
            <textarea
              rows={5}
              value={bodyText}
              onChange={(e) => setBodyText(e.target.value)}
              className="w-full rounded-md border border-input bg-card text-foreground px-2.5 py-1.5 text-xs"
            />
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2">
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1 rounded-md border border-border bg-card px-2.5 py-1.5 text-xs font-medium hover:bg-accent"
            >
              <Copy className="h-3 w-3" />
              Copy
            </button>
            <a
              href={mailtoHref}
              className="inline-flex items-center gap-1 rounded-md border border-border bg-card px-2.5 py-1.5 text-xs font-medium hover:bg-accent"
            >
              Open Mail App
            </a>
            <button
              type="button"
              disabled={sending}
              onClick={handleSendViaGmail}
              className="inline-flex items-center gap-1 rounded-md bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
            >
              {sending ? (
                <Loader2 className="h-3 w-3 animate-spin" />
              ) : (
                <Send className="h-3 w-3" />
              )}
              {sending ? "Sending..." : "Send via Gmail"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
