import { Navbar } from "@/components/layout/navbar";
import { ResumesClient } from "@/components/resumes/resumes-client";

export default function ResumesPage() {
  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />
      <ResumesClient />
    </div>
  );
}
