import { PageHeader } from "@/components/ui/primitives";
import { ProfileEditor } from "@/components/shared/profile-editor";

export default function MentorProfilePage() {
  return (
    <div>
      <PageHeader eyebrow="Account" title="Mentor Profile" description="Update your bio and technical specialties." />
      <ProfileEditor />
    </div>
  );
}
