import TelegramBot from "node-telegram-bot-api";
import { createClient } from "@supabase/supabase-js";

export function createTelegramBot(token: string, supabaseUrl?: string, supabaseKey?: string) {
  const bot = new TelegramBot(token, { polling: true });
  const supabase =
    supabaseUrl && supabaseKey ? createClient(supabaseUrl, supabaseKey) : null;

  bot.onText(/\/start/, (msg) => {
    bot.sendMessage(
      msg.chat.id,
      [
        "Job Hunt Command Center Bot ready.",
        "",
        "Commands:",
        "/new - Today's new matches",
        "/top - Top 5 highest-scoring jobs",
        "/status - Application stats summary",
        "/companies - Watched target companies",
      ].join("\n")
    );
  });

  bot.onText(/\/new/, async (msg) => {
    if (!supabase) {
      bot.sendMessage(msg.chat.id, "Supabase is not configured yet.");
      return;
    }
    const { data } = await supabase
      .from("jobs")
      .select("title, company, match_score")
      .eq("status", "new")
      .order("found_at", { ascending: false })
      .limit(5);

    if (!data || data.length === 0) {
      bot.sendMessage(msg.chat.id, "No new matches yet.");
      return;
    }

    const lines = data.map((j) => `• ${j.title} @ ${j.company} (${j.match_score}%)`);
    bot.sendMessage(msg.chat.id, `Latest Matches:\n${lines.join("\n")}`);
  });

  bot.onText(/\/top/, async (msg) => {
    if (!supabase) {
      bot.sendMessage(msg.chat.id, "Supabase is not configured yet.");
      return;
    }
    const { data } = await supabase
      .from("jobs")
      .select("title, company, match_score")
      .order("match_score", { ascending: false })
      .limit(5);

    if (!data || data.length === 0) {
      bot.sendMessage(msg.chat.id, "No scored jobs yet.");
      return;
    }

    const lines = data.map((j) => `• ${j.title} @ ${j.company} (${j.match_score}%)`);
    bot.sendMessage(msg.chat.id, `Top Matches:\n${lines.join("\n")}`);
  });

  bot.onText(/\/status/, async (msg) => {
    if (!supabase) {
      bot.sendMessage(msg.chat.id, "Supabase is not configured yet.");
      return;
    }
    const { count } = await supabase.from("jobs").select("*", { count: "exact", head: true });
    bot.sendMessage(msg.chat.id, `Total tracked jobs: ${count ?? 0}`);
  });

  bot.onText(/\/companies/, async (msg) => {
    if (!supabase) {
      bot.sendMessage(msg.chat.id, "Supabase is not configured yet.");
      return;
    }
    const { data } = await supabase.from("target_companies").select("name, active");
    if (!data || data.length === 0) {
      bot.sendMessage(msg.chat.id, "No target companies configured.");
      return;
    }
    const lines = data.map((c) => `• ${c.name} (${c.active ? "active" : "paused"})`);
    bot.sendMessage(msg.chat.id, `Target Companies:\n${lines.join("\n")}`);
  });

  return bot;
}
