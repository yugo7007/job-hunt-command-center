import { Navbar } from "@/components/layout/navbar";
import { DashboardClient } from "@/components/dashboard/dashboard-client";

export default function DashboardPage() {
  return (
    <div className="flex flex-col min-h-screen md:h-screen">
      <Navbar />
      <div className="flex-1 overflow-hidden">
        <DashboardClient />
      </div>
    </div>
  );
}
