import { Navbar } from "@/components/layout/navbar";
import { JobsClient } from "@/components/jobs/jobs-client";

export default function JobsPage() {
  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />
      <JobsClient />
    </div>
  );
}
