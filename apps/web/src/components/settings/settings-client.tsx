"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Building2,
  MapPin,
  Briefcase,
  Plus,
  X,
  Save,
  Trash2,
  Power,
  AlertCircle,
  Plug,
  Send,
  RefreshCw,
  Webhook,
  Linkedin,
  Globe,
} from "lucide-react";
import { toast } from "sonner";

interface IntegrationStatus {
  supabase: boolean;
  storage: boolean;
  gemini: boolean;
  telegram: boolean;
  gmail: boolean;
  linkedinAlerts: boolean;
  serpapi: boolean;
}

interface DiscoveredCompany {
  name: string;
  roles: string[];
  locations: string[];
  suggestedCareerUrl: string | null;
  atsType: string | null;
}
import {
  addTargetCompany,
  deleteTargetCompany,
  fetchSearchConfig,
  fetchTargetCompanies,
  toggleTargetCompany,
  updateSearchConfig,
} from "@/lib/api/settings";
import type { SearchConfig, TargetCompany } from "@/lib/types";

export function SettingsClient() {
  const [config, setConfig] = useState<SearchConfig | null>(null);
  const [keywords, setKeywords] = useState<string[]>([]);
  const [locations, setLocations] = useState<string[]>([]);
  const [seniority, setSeniority] = useState("junior");
  const [newKeyword, setNewKeyword] = useState("");
  const [newLocation, setNewLocation] = useState("");
  const [savingConfig, setSavingConfig] = useState(false);

  const [companies, setCompanies] = useState<TargetCompany[]>([]);
  const [newCompanyName, setNewCompanyName] = useState("");
  const [newCompanyUrl, setNewCompanyUrl] = useState("");
  const [addingCompany, setAddingCompany] = useState(false);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [integrations, setIntegrations] = useState<IntegrationStatus | null>(null);
  const [telegramBusy, setTelegramBusy] = useState(false);
  const [gmailSyncing, setGmailSyncing] = useState(false);
  const [serpapiSyncing, setSerpapiSyncing] = useState(false);
  const [discoveringCompanies, setDiscoveringCompanies] = useState(false);
  const [discoveredCompanies, setDiscoveredCompanies] = useState<DiscoveredCompany[]>([]);
  const [discoveredUrls, setDiscoveredUrls] = useState<Record<string, string>>({});

  const loadSettings = useCallback(async () => {
    setError(null);
    try {
      const [cfg, compList, intRes] = await Promise.all([
        fetchSearchConfig(),
        fetchTargetCompanies(),
        fetch("/api/integrations/status").then((r) => (r.ok ? r.json() : null)),
      ]);
      if (cfg) {
        setConfig(cfg);
        setKeywords(cfg.keywords ?? []);
        setLocations(cfg.locations ?? []);
        setSeniority(cfg.seniority || "junior");
      }
      setCompanies(compList);
      if (intRes) setIntegrations(intRes as IntegrationStatus);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load settings.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSettings();
  }, [loadSettings]);

  const addKeyword = () => {
    const trimmed = newKeyword.trim();
    if (!trimmed || keywords.includes(trimmed)) return;
    setKeywords((prev) => [...prev, trimmed]);
    setNewKeyword("");
  };

  const addLocation = () => {
    const trimmed = newLocation.trim();
    if (!trimmed || locations.includes(trimmed)) return;
    setLocations((prev) => [...prev, trimmed]);
    setNewLocation("");
  };

  const handleSaveConfig = async () => {
    if (!config) {
      toast.error("No search config row found in Supabase.");
      return;
    }
    setSavingConfig(true);
    try {
      const updated = await updateSearchConfig(config.id, {
        keywords,
        locations,
        seniority,
      });
      setConfig(updated);
      toast.success("Search settings saved");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to save settings.");
    } finally {
      setSavingConfig(false);
    }
  };

  const handleAddCompany = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCompanyName.trim()) {
      toast.error("Company name is required.");
      return;
    }
    setAddingCompany(true);
    try {
      const created = await addTargetCompany(newCompanyName, newCompanyUrl);
      setCompanies((prev) => [...prev, created]);
      setNewCompanyName("");
      setNewCompanyUrl("");
      toast.success(`Added ${created.name} to watchlist`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to add company.");
    } finally {
      setAddingCompany(false);
    }
  };

  const handleToggleCompany = async (company: TargetCompany) => {
    const nextActive = !company.active;
    setCompanies((prev) =>
      prev.map((c) => (c.id === company.id ? { ...c, active: nextActive } : c))
    );
    try {
      await toggleTargetCompany(company.id, nextActive);
      toast.success(`${company.name} ${nextActive ? "activated" : "paused"}`);
    } catch (err) {
      setCompanies((prev) =>
        prev.map((c) => (c.id === company.id ? { ...c, active: company.active } : c))
      );
      toast.error(err instanceof Error ? err.message : "Failed to update company.");
    }
  };

  const handleDeleteCompany = async (company: TargetCompany) => {
    const prev = companies;
    setCompanies((list) => list.filter((c) => c.id !== company.id));
    try {
      await deleteTargetCompany(company.id);
      toast.success(`Removed ${company.name}`);
    } catch (err) {
      setCompanies(prev);
      toast.error(err instanceof Error ? err.message : "Failed to delete company.");
    }
  };

  const handleDiscoverCompanies = async () => {
    setDiscoveringCompanies(true);
    try {
      const res = await fetch("/api/linkedin/discover", { method: "POST" });
      const data = (await res.json()) as {
        companies?: DiscoveredCompany[];
        error?: string;
      };
      if (!res.ok) throw new Error(data.error || "Failed to discover companies.");
      const found = data.companies || [];
      setDiscoveredCompanies(found);
      const urlMap: Record<string, string> = {};
      for (const c of found) {
        if (c.suggestedCareerUrl) urlMap[c.name] = c.suggestedCareerUrl;
      }
      setDiscoveredUrls(urlMap);
      if (found.length === 0) {
        toast.info("No untracked non-agency companies found in recent LinkedIn alerts.");
      } else {
        toast.success(`Found ${found.length} untracked company/companies in LinkedIn alerts`);
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Discovery failed.");
    } finally {
      setDiscoveringCompanies(false);
    }
  };

  const handleTrackDiscoveredCompany = async (candidate: DiscoveredCompany) => {
    const url = (discoveredUrls[candidate.name] || "").trim();
    try {
      const created = await addTargetCompany(candidate.name, url);
      setCompanies((prev) => [...prev, created]);
      setDiscoveredCompanies((prev) => prev.filter((c) => c.name !== candidate.name));
      toast.success(`Now tracking ${created.name} directly`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to add company.");
    }
  };

  return (
    <div className="container mx-auto px-4 py-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Scanner &amp; Profile Settings</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Live search roles, Central Israel locations, and target companies stored in Supabase.
          </p>
        </div>

        <button
          type="button"
          onClick={handleSaveConfig}
          disabled={savingConfig || loading || !config}
          className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
        >
          <Save className="h-4 w-4" />
          {savingConfig ? "Saving..." : "Save Search Settings"}
        </button>
      </div>

      {error && (
        <div className="flex items-center justify-between rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          <span className="inline-flex items-center gap-2">
            <AlertCircle className="h-4 w-4" /> {error}
          </span>
          <button
            type="button"
            onClick={() => loadSettings()}
            className="rounded-md bg-background px-3 py-1 text-xs font-medium text-foreground border"
          >
            Retry
          </button>
        </div>
      )}

      {loading ? (
        <div className="grid gap-6 md:grid-cols-2">
          <div className="h-48 rounded-xl border bg-muted/30 animate-pulse" />
          <div className="h-48 rounded-xl border bg-muted/30 animate-pulse" />
        </div>
      ) : (
        <>
          <div className="grid gap-6 md:grid-cols-2">
            {/* Target Roles */}
            <div className="rounded-xl border border-border/80 bg-card p-6 space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 font-semibold">
                  <Briefcase className="h-4 w-4 text-blue-400" />
                  Target Roles
                </div>
                <select
                  value={seniority}
                  onChange={(e) => setSeniority(e.target.value)}
                  aria-label="Seniority level"
                  className="rounded-md border border-input bg-surface text-foreground px-2.5 py-1 text-xs font-medium"
                >
                  <option value="entry">Entry / Graduate</option>
                  <option value="junior">Junior (0–3 yrs)</option>
                  <option value="mid">Mid-level (3–5 yrs)</option>
                  <option value="any">Any Level</option>
                </select>
              </div>

              <div className="flex flex-wrap gap-2">
                {keywords.map((role) => (
                  <span
                    key={role}
                    className="inline-flex items-center gap-1 rounded-full bg-blue-500/15 text-blue-300 ring-1 ring-inset ring-blue-500/25 px-3 py-1 text-xs font-medium"
                  >
                    {role}
                    <button
                      type="button"
                      onClick={() => setKeywords((prev) => prev.filter((k) => k !== role))}
                      aria-label={`Remove ${role}`}
                      className="rounded-full p-0.5 hover:bg-blue-500/25"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))}
              </div>

              <div className="flex gap-2">
                <input
                  type="text"
                  value={newKeyword}
                  onChange={(e) => setNewKeyword(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      addKeyword();
                    }
                  }}
                  placeholder="Add role keyword..."
                  className="flex-1 rounded-lg border border-input bg-surface text-foreground px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                />
                <button
                  type="button"
                  onClick={addKeyword}
                  className="inline-flex items-center gap-1 rounded-lg border border-border px-3 py-1.5 text-sm hover:bg-accent"
                >
                  <Plus className="h-4 w-4" /> Add
                </button>
              </div>
            </div>

            {/* Locations */}
            <div className="rounded-xl border border-border/80 bg-card p-6 space-y-4">
              <div className="flex items-center gap-2 font-semibold">
                <MapPin className="h-4 w-4 text-blue-400" />
                Central Israel Locations
              </div>

              <div className="flex flex-wrap gap-2">
                {locations.map((loc) => (
                  <span
                    key={loc}
                    className="inline-flex items-center gap-1 rounded-full bg-secondary text-secondary-foreground px-3 py-1 text-xs font-medium"
                  >
                    {loc}
                    <button
                      type="button"
                      onClick={() => setLocations((prev) => prev.filter((l) => l !== loc))}
                      aria-label={`Remove ${loc}`}
                      className="rounded-full p-0.5 hover:bg-white/10"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))}
              </div>

              <div className="flex gap-2">
                <input
                  type="text"
                  value={newLocation}
                  onChange={(e) => setNewLocation(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      addLocation();
                    }
                  }}
                  placeholder="Add city (e.g. Holon)..."
                  className="flex-1 rounded-lg border border-input bg-surface text-foreground px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                />
                <button
                  type="button"
                  onClick={addLocation}
                  className="inline-flex items-center gap-1 rounded-lg border border-border px-3 py-1.5 text-sm hover:bg-accent"
                >
                  <Plus className="h-4 w-4" /> Add
                </button>
              </div>
            </div>
          </div>

          {/* Target Companies Watchlist */}
          <div className="rounded-xl border border-border/80 bg-card p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-semibold">
                <Building2 className="h-4 w-4 text-blue-400" />
                Target Companies Watchlist
              </div>
              <button
                type="button"
                disabled={discoveringCompanies}
                onClick={handleDiscoverCompanies}
                className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium hover:bg-accent disabled:opacity-50"
              >
                <Linkedin
                  className={`h-3.5 w-3.5 text-blue-400 ${
                    discoveringCompanies ? "animate-pulse" : ""
                  }`}
                />
                {discoveringCompanies
                  ? "Scanning Alerts..."
                  : "Discover Companies from LinkedIn Alerts"}
              </button>
            </div>

            {discoveredCompanies.length > 0 && (
              <div className="rounded-lg border border-blue-500/25 bg-blue-500/5 p-3.5 space-y-2.5">
                <p className="text-xs font-semibold text-blue-400">
                  Suggested Companies from Recent LinkedIn Alerts (agencies &amp; chip roles filtered out)
                </p>
                <div className="space-y-2">
                  {discoveredCompanies.map((cand) => (
                    <div
                      key={cand.name}
                      className="flex flex-col sm:flex-row sm:items-center gap-2 rounded-md border border-border/80 bg-card p-2.5 text-xs"
                    >
                      <div className="flex-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-semibold text-sm">{cand.name}</span>
                          {cand.atsType && (
                            <span className="rounded-full bg-emerald-500/15 text-emerald-300 px-2 py-0.5 text-[10px] font-medium">
                              {cand.atsType} detected
                            </span>
                          )}
                        </div>
                        <p className="text-muted-foreground truncate">
                          {cand.roles.slice(0, 2).join(", ")}
                          {cand.locations.length > 0 ? ` · ${cand.locations[0]}` : ""}
                        </p>
                      </div>
                      <input
                        type="url"
                        value={discoveredUrls[cand.name] || ""}
                        onChange={(e) =>
                          setDiscoveredUrls((prev) => ({
                            ...prev,
                            [cand.name]: e.target.value,
                          }))
                        }
                        placeholder="Comeet / Lever / Greenhouse / Ashby URL..."
                        className="sm:w-72 rounded-md border border-input bg-surface text-foreground px-2.5 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-primary"
                      />
                      <button
                        type="button"
                        onClick={() => handleTrackDiscoveredCompany(cand)}
                        className="inline-flex items-center justify-center gap-1 rounded-md bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground hover:bg-primary/90"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        Track
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <form onSubmit={handleAddCompany} className="grid gap-3 sm:grid-cols-[1fr_1.5fr_auto]">
              <input
                type="text"
                required
                value={newCompanyName}
                onChange={(e) => setNewCompanyName(e.target.value)}
                placeholder="Company name (e.g. Mobileye)"
                className="rounded-lg border border-input bg-surface text-foreground px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
              />
              <input
                type="url"
                value={newCompanyUrl}
                onChange={(e) => setNewCompanyUrl(e.target.value)}
                placeholder="Careers page URL (https://...)"
                className="rounded-lg border border-input bg-surface text-foreground px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
              />
              <button
                type="submit"
                disabled={addingCompany}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
              >
                <Plus className="h-4 w-4" />
                {addingCompany ? "Adding..." : "Add Company"}
              </button>
            </form>

            <div className="space-y-2">
              {companies.length === 0 ? (
                <p className="text-sm text-muted-foreground">No target companies yet.</p>
              ) : (
                companies.map((company) => (
                  <div
                    key={company.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border/80 bg-surface/60 p-3"
                  >
                    <div className="min-w-0">
                      <p className="font-medium text-sm">{company.name}</p>
                      {company.career_page_url && (
                        <a
                          href={company.career_page_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-xs text-blue-400 hover:text-blue-300 hover:underline break-all"
                        >
                          {company.career_page_url}
                        </a>
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleToggleCompany(company)}
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium ${
                          company.active
                            ? "bg-emerald-500/15 text-emerald-300 ring-1 ring-inset ring-emerald-500/25"
                            : "bg-muted text-muted-foreground"
                        }`}
                      >
                        <Power className="h-3 w-3" />
                        {company.active ? "Active" : "Paused"}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteCompany(company)}
                        aria-label={`Delete ${company.name}`}
                        className="p-1.5 rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Connected Integrations */}
          <div className="rounded-xl border border-border/80 bg-card p-6 space-y-4">
            <div className="flex items-center gap-2 font-semibold">
              <Plug className="h-4 w-4 text-blue-400" />
              Connected Integrations
            </div>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {[
                { label: "Supabase DB", ready: integrations?.supabase },
                { label: "Private Resume Storage", ready: integrations?.storage },
                { label: "Gemini AI", ready: integrations?.gemini },
                { label: "Telegram Bot", ready: integrations?.telegram },
                { label: "Gmail OAuth", ready: integrations?.gmail },
                { label: "LinkedIn Email Alerts", ready: integrations?.linkedinAlerts },
                { label: "SerpAPI (Google Jobs)", ready: integrations?.serpapi, fallback: "Add SERPAPI_KEY" },
              ].map((item) => (
                <div
                  key={item.label}
                  className="flex items-center justify-between rounded-lg border border-border/80 bg-surface/60 px-3 py-2.5 text-sm"
                >
                  <span className="font-medium">{item.label}</span>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                      item.ready
                        ? "bg-emerald-500/15 text-emerald-300 ring-1 ring-inset ring-emerald-500/25"
                        : "bg-muted text-muted-foreground"
                    }`}
                  >
                    {item.ready ? "Connected" : item.fallback || "Not configured"}
                  </span>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-2 border-t">
              <button
                type="button"
                disabled={telegramBusy}
                onClick={async () => {
                  setTelegramBusy(true);
                  try {
                    const res = await fetch("/api/telegram/setup", {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({ action: "webhook" }),
                    });
                    const data = (await res.json()) as { webhookUrl?: string; error?: string };
                    if (!res.ok) throw new Error(data.error || "Webhook registration failed.");
                    toast.success(`Telegram webhook registered: ${data.webhookUrl}`);
                  } catch (err) {
                    toast.error(err instanceof Error ? err.message : "Webhook setup failed.");
                  } finally {
                    setTelegramBusy(false);
                  }
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium hover:bg-accent disabled:opacity-50"
              >
                <Webhook className="h-3.5 w-3.5" />
                Register Telegram Webhook
              </button>

              <button
                type="button"
                disabled={telegramBusy}
                onClick={async () => {
                  setTelegramBusy(true);
                  try {
                    const res = await fetch("/api/telegram/setup", {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({ action: "test" }),
                    });
                    const data = (await res.json()) as { error?: string };
                    if (!res.ok) throw new Error(data.error || "Test failed.");
                    toast.success("Test alert sent to Telegram!");
                  } catch (err) {
                    toast.error(err instanceof Error ? err.message : "Test alert failed.");
                  } finally {
                    setTelegramBusy(false);
                  }
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium hover:bg-accent disabled:opacity-50"
              >
                <Send className="h-3.5 w-3.5" />
                Send Test Telegram Alert
              </button>

              <button
                type="button"
                disabled={gmailSyncing}
                onClick={async () => {
                  setGmailSyncing(true);
                  try {
                    const res = await fetch("/api/gmail/sync", { method: "POST" });
                    const data = (await res.json()) as { syncedCount?: number; error?: string };
                    if (!res.ok) throw new Error(data.error || "Gmail sync failed.");
                    toast.success(`Gmail synced (${data.syncedCount ?? 0} new reply/replies)`);
                  } catch (err) {
                    toast.error(err instanceof Error ? err.message : "Gmail sync failed.");
                  } finally {
                    setGmailSyncing(false);
                  }
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium hover:bg-accent disabled:opacity-50"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${gmailSyncing ? "animate-spin" : ""}`} />
                Sync Gmail Inbox Now
              </button>

              <button
                type="button"
                disabled={discoveringCompanies}
                onClick={handleDiscoverCompanies}
                className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium hover:bg-accent disabled:opacity-50"
              >
                <Linkedin className={`h-3.5 w-3.5 text-blue-400 ${discoveringCompanies ? "animate-pulse" : ""}`} />
                {discoveringCompanies ? "Discovering Companies..." : "Discover Companies from LinkedIn"}
              </button>

              <button
                type="button"
                disabled={serpapiSyncing}
                onClick={async () => {
                  setSerpapiSyncing(true);
                  try {
                    const res = await fetch("/api/serpapi/sync", { method: "POST" });
                    const data = (await res.json()) as {
                      boardsDiscovered?: string[];
                      insertedCount?: number;
                      matchedCount?: number;
                      autoDismissedCount?: number;
                      error?: string;
                    };
                    if (!res.ok) throw new Error(data.error || "SerpAPI scan failed.");
                    toast.success(
                      `SerpAPI scan complete: scanned ${data.boardsDiscovered?.length ?? 0} discovered boards, added ${data.insertedCount ?? 0} to New Matches (${data.matchedCount ?? 0} passed filters, ${data.autoDismissedCount ?? 0} auto-dismissed)`
                    );
                  } catch (err) {
                    toast.error(err instanceof Error ? err.message : "SerpAPI scan failed.");
                  } finally {
                    setSerpapiSyncing(false);
                  }
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium hover:bg-accent disabled:opacity-50"
              >
                <Globe className={`h-3.5 w-3.5 text-emerald-400 ${serpapiSyncing ? "animate-spin" : ""}`} />
                {serpapiSyncing ? "Scanning Israeli ATS Boards..." : "Run SerpAPI Israel Scan (2 credits)"}
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
