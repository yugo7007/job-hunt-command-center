import { Navbar } from "@/components/layout/navbar";
import { AnalyticsClient } from "@/components/analytics/analytics-client";

export default function AnalyticsPage() {
  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />
      <AnalyticsClient />
    </div>
  );
}
