import { Navbar } from "@/components/layout/navbar";
import { Building2, MapPin, Briefcase } from "lucide-react";

const configuredRoles = [
  "System Engineer",
  "RF Engineer",
  "Embedded Systems Engineer",
  "Board Design Engineer",
  "PCB Design Engineer",
];

const configuredLocations = [
  "Tel Aviv",
  "Herzliya",
  "Kfar Saba",
  "Rishon LeZion",
  "Rehovot",
  "Ness Ziona",
  "Ashdod",
  "Raanana",
  "Petah Tikva",
  "Netanya",
];

const targetCompanies = [
  { name: "SolarEdge", url: "https://www.solaredge.com/en/company/careers" },
];

export default function SettingsPage() {
  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />
      <div className="container mx-auto px-4 py-8 space-y-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Scanner &amp; Profile Settings</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Default search configuration seeded into Supabase (`search_configs` &amp;
            `target_companies`).
          </p>
        </div>

        <div className="grid gap-6 md:grid-cols-2">
          <div className="rounded-xl border bg-card p-6">
            <div className="flex items-center gap-2 font-semibold mb-4">
              <Briefcase className="h-4 w-4 text-primary" />
              Target Roles (Junior · 0–3 yrs)
            </div>
            <div className="flex flex-wrap gap-2">
              {configuredRoles.map((role) => (
                <span
                  key={role}
                  className="rounded-full bg-primary/10 text-primary px-3 py-1 text-xs font-medium"
                >
                  {role}
                </span>
              ))}
            </div>
          </div>

          <div className="rounded-xl border bg-card p-6">
            <div className="flex items-center gap-2 font-semibold mb-4">
              <MapPin className="h-4 w-4 text-primary" />
              Central Israel Perimeter (~50km from TLV)
            </div>
            <div className="flex flex-wrap gap-2">
              {configuredLocations.map((loc) => (
                <span
                  key={loc}
                  className="rounded-full bg-secondary text-secondary-foreground px-3 py-1 text-xs font-medium"
                >
                  {loc}
                </span>
              ))}
            </div>
          </div>
        </div>

        <div className="rounded-xl border bg-card p-6">
          <div className="flex items-center gap-2 font-semibold mb-4">
            <Building2 className="h-4 w-4 text-primary" />
            Target Companies Watchlist
          </div>
          <div className="space-y-2">
            {targetCompanies.map((company) => (
              <div
                key={company.name}
                className="flex items-center justify-between rounded-lg border p-3"
              >
                <div>
                  <p className="font-medium text-sm">{company.name}</p>
                  <a
                    href={company.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-xs text-primary hover:underline"
                  >
                    {company.url}
                  </a>
                </div>
                <span className="rounded-full bg-emerald-100 text-emerald-700 px-2.5 py-0.5 text-xs font-medium">
                  Active
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
