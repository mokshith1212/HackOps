import { PageHeader } from "@/components/ui/primitives";
import { ProfileEditor } from "@/components/shared/profile-editor";

export default function OrganizerSettingsPage() {
  return (
    <div>
      <PageHeader
        eyebrow="Account"
        title="Organizer Settings"
        description="Manage your organizer profile, contact details, and organization metadata."
      />
      <ProfileEditor />
    </div>
  );
}
