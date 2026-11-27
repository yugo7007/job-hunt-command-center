import { Navbar } from "@/components/layout/navbar";
import { SettingsClient } from "@/components/settings/settings-client";

export default function SettingsPage() {
  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />
      <SettingsClient />
    </div>
  );
}
