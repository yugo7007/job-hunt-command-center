import { Navbar } from "@/components/layout/navbar";
import { Search, Clock } from "lucide-react";

export default function JobsPage() {
  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />
      <div className="container mx-auto px-4 py-8">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Discovered Jobs</h1>
            <p className="text-sm text-muted-foreground mt-1">
              Hourly scans across Google Jobs, RSS feeds, and target company career pages.
            </p>
          </div>
        </div>

        <div className="rounded-xl border bg-card p-8 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary mb-4">
            <Search className="h-6 w-6" />
          </div>
          <h2 className="text-lg font-semibold">Live Job Feed Coming in Phase 2 &amp; 3</h2>
          <p className="text-sm text-muted-foreground max-w-md mx-auto mt-2">
            Connect your Supabase project and run the hourly scanner workflow to populate this
            feed with scored matches across Central Israel.
          </p>
          <div className="inline-flex items-center gap-1.5 text-xs text-muted-foreground mt-4">
            <Clock className="h-3.5 w-3.5" />
            Configured scan cadence: Every hour via GitHub Actions
          </div>
        </div>
      </div>
    </div>
  );
}
