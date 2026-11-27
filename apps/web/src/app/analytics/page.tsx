import { Navbar } from "@/components/layout/navbar";
import { BarChart3 } from "lucide-react";

export default function AnalyticsPage() {
  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />
      <div className="container mx-auto px-4 py-8">
        <div className="mb-6">
          <h1 className="text-2xl font-bold tracking-tight">Analytics</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Application velocity, response rates, and interview conversion metrics.
          </p>
        </div>

        <div className="rounded-xl border bg-card p-8 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary mb-4">
            <BarChart3 className="h-6 w-6" />
          </div>
          <h2 className="text-lg font-semibold">Analytics Panel Coming in Phase 6</h2>
          <p className="text-sm text-muted-foreground max-w-md mx-auto mt-2">
            Once applications and Gmail response tracking are connected, this view displays weekly
            application trends, response rates, and stage conversion funnels.
          </p>
        </div>
      </div>
    </div>
  );
}
