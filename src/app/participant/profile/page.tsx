import { PageHeader } from "@/components/ui/primitives";
import { ProfileEditor } from "@/components/shared/profile-editor";

export default function ParticipantProfilePage() {
  return (
    <div>
      <PageHeader
        eyebrow="Account"
        title="Participant Profile"
        description="Update your skills and bio so teams can discover you easily."
      />
      <ProfileEditor />
    </div>
  );
}
